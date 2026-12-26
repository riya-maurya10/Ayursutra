package com.ayursutra.scheduler;

import com.ayursutra.exception.SchedulingConflictException;
import com.mongodb.client.model.FindOneAndUpdateOptions;
import com.mongodb.client.model.ReturnDocument;
import com.mongodb.client.result.UpdateResult;
import org.bson.Document;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.MongoOperations;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Collections;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Supplier;

/**
 * Coordinates scheduling across threads and backend instances using MongoDB
 * server-side time ({@code $$NOW}), periodic lease renewal, and durable monotonic
 * fencing tokens in {@code scheduling_fences}.
 *
 * Production defaults:
 * - {@link #DEFAULT_LOCK_TTL_MILLIS} = 30,000 ms
 * - {@link #DEFAULT_RENEWAL_INTERVAL_MILLIS} = 10,000 ms
 * - {@link #DEFAULT_ACQUIRE_TIMEOUT_MILLIS} = 35,000 ms
 */
@Component
public class SchedulingCoordinator {

    public static final String LOCK_COLLECTION = "scheduling_locks";
    public static final String FENCE_COLLECTION = "scheduling_fences";

    public static final long DEFAULT_LOCK_TTL_MILLIS = 30_000L;
    public static final long DEFAULT_RENEWAL_INTERVAL_MILLIS = 10_000L;
    public static final long DEFAULT_ACQUIRE_TIMEOUT_MILLIS = 35_000L;
    static final long DEFAULT_CLEANUP_TTL_MILLIS = 86_400_000L;

    private static final Date EPOCH_DATE = new Date(0L);

    private static final ScheduledExecutorService RENEWAL_EXECUTOR =
            Executors.newScheduledThreadPool(2, runnable -> {
                Thread thread = new Thread(runnable, "scheduling-lease-renewer");
                thread.setDaemon(true);
                return thread;
            });

    private static final ThreadLocal<LeaseState> ACTIVE_LEASE = new ThreadLocal<>();

    private final MongoOperations mongoOperations;
    private final long lockTtlMillis;
    private final long renewalIntervalMillis;
    private final long acquireTimeoutMillis;
    private final ConcurrentHashMap<String, ReentrantLock> localLocks = new ConcurrentHashMap<>();

    public SchedulingCoordinator() {
        this(null, DEFAULT_LOCK_TTL_MILLIS, DEFAULT_RENEWAL_INTERVAL_MILLIS, DEFAULT_ACQUIRE_TIMEOUT_MILLIS);
    }

    @Autowired
    public SchedulingCoordinator(@Autowired(required = false) MongoOperations mongoOperations) {
        this(mongoOperations, DEFAULT_LOCK_TTL_MILLIS, DEFAULT_RENEWAL_INTERVAL_MILLIS, DEFAULT_ACQUIRE_TIMEOUT_MILLIS);
    }

    /**
     * Package/test constructor allowing deterministic lease-expiry and timeout configuration
     * while preserving production defaults on the Spring-injected constructor.
     */
    public SchedulingCoordinator(
            MongoOperations mongoOperations,
            long lockTtlMillis,
            long renewalIntervalMillis,
            long acquireTimeoutMillis) {
        this.mongoOperations = mongoOperations;
        this.lockTtlMillis = lockTtlMillis;
        this.renewalIntervalMillis = renewalIntervalMillis;
        this.acquireTimeoutMillis = acquireTimeoutMillis;
    }

    public <T> T executeWithLocks(Collection<String> rawLockKeys, Supplier<T> action) {
        if (rawLockKeys == null || rawLockKeys.isEmpty()) {
            return action.get();
        }

        TreeSet<String> sortedKeys = new TreeSet<>();
        for (String key : rawLockKeys) {
            if (key != null && !key.isBlank()) {
                sortedKeys.add(key);
            }
        }
        if (sortedKeys.isEmpty()) {
            return action.get();
        }

        List<String> keys = new ArrayList<>(sortedKeys);

        if (mongoOperations == null) {
            return executeWithLocalLocks(keys, action);
        }

        String lockToken = UUID.randomUUID().toString();
        Map<String, Long> acquiredFences = new LinkedHashMap<>();
        AtomicBoolean leaseLost = new AtomicBoolean(false);
        ScheduledFuture<?> renewalFuture = null;
        LeaseState previousLease = ACTIVE_LEASE.get();

        try {
            long deadline = System.currentTimeMillis() + acquireTimeoutMillis;
            for (String key : keys) {
                long fence = acquireDistributedLockAndIssueFence(key, lockToken, deadline);
                acquiredFences.put(key, fence);
            }

            LeaseState state = new LeaseState(lockToken, acquiredFences, leaseLost);
            ACTIVE_LEASE.set(state);

            if (renewalIntervalMillis > 0) {
                renewalFuture = RENEWAL_EXECUTOR.scheduleAtFixedRate(
                        () -> renewAllLeases(keys, lockToken, leaseLost),
                        renewalIntervalMillis,
                        renewalIntervalMillis,
                        TimeUnit.MILLISECONDS
                );
            }

            return action.get();
        } finally {
            if (renewalFuture != null) {
                renewalFuture.cancel(false);
            }
            if (previousLease != null) {
                ACTIVE_LEASE.set(previousLease);
            } else {
                ACTIVE_LEASE.remove();
            }

            List<String> toRelease = new ArrayList<>(acquiredFences.keySet());
            Collections.reverse(toRelease);
            for (String key : toRelease) {
                releaseDistributedLock(key, lockToken);
            }
        }
    }

    /**
     * Enforces an atomic database fencing barrier inside the active transaction/write unit.
     * Any stale holder whose lease expired and was superseded by a newer {@code lastIssuedFence}
     * fails deterministically either by {@code matchedCount == 0} or MongoDB {@code WriteConflict}.
     */
    public void assertActiveLeaseAndAdvanceFences() {
        if (mongoOperations == null) {
            return;
        }
        LeaseState state = ACTIVE_LEASE.get();
        if (state == null || state.fences.isEmpty()) {
            return;
        }
        if (state.leaseLost.get()) {
            throw new SchedulingConflictException(
                    SchedulingErrorCode.SCHEDULER_BUSY,
                    "Scheduling lease expired before commit. Please retry safely."
            );
        }

        for (Map.Entry<String, Long> entry : state.fences.entrySet()) {
            String key = entry.getKey();
            long fence = entry.getValue();

            Query fenceQuery = Query.query(
                    Criteria.where("_id").is(key)
                            .and("lastIssuedFence").is(fence)
                            .and("lastCommittedFence").lt(fence)
            );
            Update fenceUpdate = new Update()
                    .set("lastCommittedFence", fence)
                    .set("lastCommittedToken", state.lockToken);

            try {
                UpdateResult result = mongoOperations.updateFirst(fenceQuery, fenceUpdate, FENCE_COLLECTION);
                if (result.getMatchedCount() == 0) {
                    throw new SchedulingConflictException(
                            SchedulingErrorCode.SCHEDULER_BUSY,
                            "Scheduling operation was superseded by a newer concurrent request (stale fence "
                                    + fence + "). Please retry safely."
                    );
                }
            } catch (RuntimeException ex) {
                if (ex instanceof SchedulingConflictException) {
                    throw ex;
                }
                if (SchedulingSupport.isWriteConflictOrTransientTxError(ex)) {
                    throw new SchedulingConflictException(
                            SchedulingErrorCode.SCHEDULER_BUSY,
                            "Scheduling fencing conflict detected during commit. Please retry safely."
                    );
                }
                throw ex;
            }
        }
    }

    public Long getCurrentFenceForKey(String key) {
        LeaseState state = ACTIVE_LEASE.get();
        return state != null ? state.fences.get(key) : null;
    }

    private <T> T executeWithLocalLocks(List<String> keys, Supplier<T> action) {
        List<ReentrantLock> locks = new ArrayList<>(keys.size());
        for (String key : keys) {
            ReentrantLock lock = localLocks.computeIfAbsent(key, k -> new ReentrantLock());
            lock.lock();
            locks.add(lock);
        }
        try {
            return action.get();
        } finally {
            for (int i = locks.size() - 1; i >= 0; i--) {
                locks.get(i).unlock();
            }
        }
    }

    private long acquireDistributedLockAndIssueFence(String key, String lockToken, long deadlineMillis) {
        while (true) {
            Document filter = new Document("_id", key);
            Document canAcquire = new Document("$or", List.of(
                    new Document("$eq", List.of(new Document("$type", "$expiresAt"), "missing")),
                    new Document("$eq", Arrays.asList("$expiresAt", null)),
                    new Document("$lte", List.of("$expiresAt", "$$NOW"))
            ));

            List<Document> pipeline = List.of(
                    new Document("$set", new Document()
                            .append("lockToken", new Document("$cond", List.of(canAcquire, lockToken, "$lockToken")))
                            .append("acquiredAt", new Document("$cond", List.of(canAcquire, "$$NOW", "$acquiredAt")))
                            .append("expiresAt", new Document("$cond", List.of(
                                    canAcquire,
                                    new Document("$add", List.of("$$NOW", lockTtlMillis)),
                                    "$expiresAt")))
                            .append("lastRenewedAt", new Document("$cond", List.of(canAcquire, "$$NOW", "$lastRenewedAt")))
                            .append("cleanupAt", new Document("$cond", List.of(
                                    canAcquire,
                                    new Document("$add", List.of("$$NOW", DEFAULT_CLEANUP_TTL_MILLIS)),
                                    "$cleanupAt")))
                            .append("releasedAt", new Document("$cond", List.of(canAcquire, "$$REMOVE", "$releasedAt"))))
            );

            try {
                Document doc = mongoOperations.getCollection(LOCK_COLLECTION).findOneAndUpdate(
                        filter,
                        pipeline,
                        new FindOneAndUpdateOptions().upsert(true).returnDocument(ReturnDocument.AFTER)
                );
                if (doc != null && lockToken.equals(doc.getString("lockToken"))) {
                    return issueMonotonicFence(key, lockToken);
                }
            } catch (RuntimeException ex) {
                if (!SchedulingSupport.isDuplicateKeyViolation(ex)) {
                    throw ex;
                }
            }

            if (System.currentTimeMillis() >= deadlineMillis) {
                throw new SchedulingConflictException(
                        SchedulingErrorCode.SCHEDULER_BUSY,
                        "Scheduling system is currently busy handling overlapping bookings for "
                                + key + ". Please retry."
                );
            }

            try {
                long sleepMs = ThreadLocalRandom.current().nextLong(15, 45);
                Thread.sleep(sleepMs);
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
                throw new SchedulingConflictException(
                        SchedulingErrorCode.SCHEDULER_BUSY,
                        "Scheduling request was interrupted while waiting for lock. Please retry."
                );
            }
        }
    }

    private long issueMonotonicFence(String key, String lockToken) {
        List<Document> pipeline = List.of(
                new Document("$set", new Document()
                        .append("lastIssuedFence", new Document("$add", List.of(
                                new Document("$ifNull", List.of("$lastIssuedFence", 0L)),
                                1L)))
                        .append("lastCommittedFence", new Document("$ifNull", List.of("$lastCommittedFence", 0L)))
                        .append("lastIssuedToken", lockToken)
                        .append("updatedAt", "$$NOW"))
        );

        Document fenceDoc = mongoOperations.getCollection(FENCE_COLLECTION).findOneAndUpdate(
                new Document("_id", key),
                pipeline,
                new FindOneAndUpdateOptions().upsert(true).returnDocument(ReturnDocument.AFTER)
        );
        if (fenceDoc == null || !(fenceDoc.get("lastIssuedFence") instanceof Number num)) {
            throw new IllegalStateException("Failed to issue monotonic fencing token for key " + key);
        }
        return num.longValue();
    }

    private void renewAllLeases(List<String> keys, String lockToken, AtomicBoolean leaseLost) {
        if (leaseLost.get()) {
            return;
        }
        for (String key : keys) {
            try {
                Document filter = new Document("_id", key)
                        .append("lockToken", lockToken)
                        .append("$expr", new Document("$gt", List.of("$expiresAt", "$$NOW")));
                List<Document> pipeline = List.of(
                        new Document("$set", new Document()
                                .append("expiresAt", new Document("$add", List.of("$$NOW", lockTtlMillis)))
                                .append("lastRenewedAt", "$$NOW")
                                .append("cleanupAt", new Document("$add", List.of("$$NOW", DEFAULT_CLEANUP_TTL_MILLIS))))
                );
                Document renewed = mongoOperations.getCollection(LOCK_COLLECTION).findOneAndUpdate(
                        filter,
                        pipeline,
                        new FindOneAndUpdateOptions().returnDocument(ReturnDocument.AFTER)
                );
                if (renewed == null) {
                    leaseLost.set(true);
                    return;
                }
            } catch (Exception ignored) {
                // Transient renewal error; next cycle or commit fencing check will validate ownership
            }
        }
    }

    private void releaseDistributedLock(String key, String lockToken) {
        try {
            List<Document> pipeline = List.of(
                    new Document("$set", new Document()
                            .append("lockToken", null)
                            .append("expiresAt", EPOCH_DATE)
                            .append("releasedAt", "$$NOW")
                            .append("cleanupAt", new Document("$add", List.of("$$NOW", DEFAULT_CLEANUP_TTL_MILLIS))))
            );
            mongoOperations.getCollection(LOCK_COLLECTION).updateOne(
                    new Document("_id", key).append("lockToken", lockToken),
                    pipeline
            );
        } catch (Exception ignored) {
            // Lease expires automatically at expiresAt via MongoDB $$NOW
        }
    }

    private record LeaseState(
            String lockToken,
            Map<String, Long> fences,
            AtomicBoolean leaseLost
    ) {
    }
}
