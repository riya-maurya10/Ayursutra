package com.ayursutra.scheduler;

import com.ayursutra.exception.BadRequestException;
import com.ayursutra.exception.SchedulingConflictException;
import com.ayursutra.exception.SchedulingTransactionException;
import com.mongodb.MongoException;
import org.bson.Document;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.MongoDatabaseFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionException;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Supplier;

/**
 * Shared transaction-capability, duplicate-key/write-conflict translation, and lock-key helpers
 * used by single-session, multi-day, and direct session scheduling services.
 */
final class SchedulingSupport {

    private SchedulingSupport() {
    }

    static List<String> buildLockKeys(
            String therapyPlanId,
            String patientId,
            Collection<LocalDate> dates) {

        Set<String> keys = new LinkedHashSet<>();
        if (therapyPlanId != null && !therapyPlanId.isBlank()) {
            keys.add("plan:" + therapyPlanId);
        }
        if (patientId != null && !patientId.isBlank()) {
            keys.add("patient:" + patientId);
        }
        if (dates != null) {
            for (LocalDate date : dates) {
                if (date != null) {
                    keys.add("slot-date:" + date.minusDays(1));
                    keys.add("slot-date:" + date);
                    keys.add("slot-date:" + date.plusDays(1));
                }
            }
        }
        return new ArrayList<>(keys);
    }

    static boolean supportsMongoTransactions(
            PlatformTransactionManager transactionManager,
            MongoDatabaseFactory mongoDatabaseFactory) {
        if (transactionManager == null || mongoDatabaseFactory == null) {
            return false;
        }
        try {
            Document hello = mongoDatabaseFactory.getMongoDatabase().runCommand(new Document("hello", 1));
            return hello != null && (hello.getString("setName") != null || "isdbgrid".equals(hello.getString("msg")));
        } catch (Exception ex) {
            return false;
        }
    }

    static boolean isUnsupportedTransactionError(Throwable throwable) {
        Throwable curr = throwable;
        while (curr != null) {
            String msg = curr.getMessage();
            if (msg != null && (msg.contains("Transaction numbers are only allowed on a replica set")
                    || msg.contains("Sessions are not supported"))) {
                return true;
            }
            curr = curr.getCause();
        }
        return false;
    }

    static boolean isDuplicateKeyViolation(Throwable throwable) {
        Throwable curr = throwable;
        while (curr != null) {
            if (curr instanceof DuplicateKeyException) {
                return true;
            }
            if (curr instanceof MongoException mongoEx && mongoEx.getCode() == 11000) {
                return true;
            }
            String msg = curr.getMessage();
            if (msg != null && (msg.contains("E11000 duplicate key error")
                    || msg.contains("uniq_active_plan_therapy_day_seq"))) {
                return true;
            }
            curr = curr.getCause();
        }
        return false;
    }

    static boolean isWriteConflictOrTransientTxError(Throwable throwable) {
        Throwable curr = throwable;
        while (curr != null) {
            if (curr instanceof MongoException mongoEx) {
                if (mongoEx.getCode() == 112 || mongoEx.hasErrorLabel(MongoException.TRANSIENT_TRANSACTION_ERROR_LABEL)) {
                    return true;
                }
            }
            String msg = curr.getMessage();
            if (msg != null && (msg.contains("WriteConflict")
                    || msg.contains("TransientTransactionError")
                    || msg.contains("Write conflict"))) {
                return true;
            }
            curr = curr.getCause();
        }
        return false;
    }

    /**
     * Executes scheduling writes atomically inside a MongoDB transaction and enforces the
     * commit-time fencing barrier before commit. Fails closed whenever MongoDB transactions
     * are unavailable or cannot be established/committed cleanly.
     */
    static <T> T executeTransactionally(
            PlatformTransactionManager transactionManager,
            MongoDatabaseFactory mongoDatabaseFactory,
            SchedulingCoordinator schedulingCoordinator,
            boolean enforceFence,
            Supplier<T> work) {

        if (!supportsMongoTransactions(transactionManager, mongoDatabaseFactory)) {
            throw new SchedulingTransactionException(
                    SchedulingErrorCode.TRANSACTIONS_UNAVAILABLE,
                    "Scheduling aborted: MongoDB multi-document transactions are required for atomic scheduling but are unavailable."
            );
        }

        try {
            TransactionTemplate txTemplate = new TransactionTemplate(transactionManager);
            T result = txTemplate.execute(status -> {
                T value = work.get();
                if (enforceFence && schedulingCoordinator != null) {
                    schedulingCoordinator.assertActiveLeaseAndAdvanceFences();
                }
                return value;
            });
            if (result == null) {
                throw new SchedulingTransactionException(
                        SchedulingErrorCode.TRANSACTION_FAILED,
                        "Scheduling aborted: atomic transaction produced no result."
                );
            }
            return result;
        } catch (SchedulingConflictException | SchedulingTransactionException | BadRequestException | AccessDeniedException ex) {
            throw ex;
        } catch (RuntimeException ex) {
            if (isWriteConflictOrTransientTxError(ex)) {
                throw new SchedulingConflictException(
                        SchedulingErrorCode.SCHEDULER_BUSY,
                        "Scheduling lock expired or conflicted with another concurrent scheduling request. Please retry.",
                        ex
                );
            }
            if (isDuplicateKeyViolation(ex)) {
                throw new BadRequestException(
                        SchedulingErrorCode.DUPLICATE_SESSION,
                        "Duplicate Session: One or more plan items are already scheduled."
                );
            }
            if (ex instanceof TransactionException || isUnsupportedTransactionError(ex)) {
                throw new SchedulingTransactionException(
                        SchedulingErrorCode.TRANSACTION_FAILED,
                        "Scheduling aborted: atomic transaction failed to establish or commit (" + ex.getMessage() + ").",
                        ex
                );
            }
            throw ex;
        }
    }
}
