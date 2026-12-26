package com.ayursutra.backend;

import com.ayursutra.constant.Role;
import com.ayursutra.constant.RoomType;
import com.ayursutra.constant.TherapySessionStatus;
import com.ayursutra.constant.VerificationStatus;
import com.ayursutra.dto.request.MultiDayScheduleRequest;
import com.ayursutra.dto.request.TherapySessionRequest;
import com.ayursutra.dto.response.MultiDayScheduleResponse;
import com.ayursutra.dto.response.TherapySessionResponse;
import com.ayursutra.entity.Notification;
import com.ayursutra.entity.Patient;
import com.ayursutra.entity.Room;
import com.ayursutra.entity.Therapist;
import com.ayursutra.entity.Therapy;
import com.ayursutra.entity.TherapyPlan;
import com.ayursutra.entity.TherapyPlanItem;
import com.ayursutra.entity.TherapySession;
import com.ayursutra.entity.User;
import com.ayursutra.entity.UserSettings;
import com.ayursutra.exception.BadRequestException;
import com.ayursutra.exception.SchedulingConflictException;
import com.ayursutra.exception.SchedulingTransactionException;
import com.ayursutra.repository.NotificationRepository;
import com.ayursutra.repository.PatientRepository;
import com.ayursutra.repository.RoomRepository;
import com.ayursutra.repository.TherapistRepository;
import com.ayursutra.repository.TherapyDependencyRepository;
import com.ayursutra.repository.TherapyPlanRepository;
import com.ayursutra.repository.TherapyRepository;
import com.ayursutra.repository.TherapySessionRepository;
import com.ayursutra.repository.UserRepository;
import com.ayursutra.repository.UserSettingsRepository;
import com.ayursutra.scheduler.MultiDayScheduleService;
import com.ayursutra.scheduler.MultiDayScheduleServiceImpl;
import com.ayursutra.scheduler.SchedulingCoordinator;
import com.ayursutra.scheduler.SchedulingErrorCode;
import com.ayursutra.scheduler.SchedulingRequest;
import com.ayursutra.scheduler.SchedulingResponse;
import com.ayursutra.scheduler.SchedulingService;
import com.ayursutra.scheduler.SchedulingServiceImpl;
import com.ayursutra.service.TherapySessionService;
import com.mongodb.client.model.IndexOptions;
import org.bson.Document;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.TestMethodOrder;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.MongoDatabaseFactory;
import org.springframework.data.mongodb.MongoTransactionManager;
import org.springframework.data.mongodb.core.MongoOperations;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("scheduler-test")
@EnabledIfEnvironmentVariable(named = "SCHEDULER_TEST_MONGODB_URI", matches = ".+")
@TestPropertySource(properties = {
        "spring.data.mongodb.auto-index-creation=false"
})
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
public class SchedulerConcurrencyIntegrationTest {

    private static final String ISOLATED_DB_NAME = "ayursutra_scheduler_test";
    private static final String ACTIVE_PLAN_ITEM_INDEX = "uniq_active_plan_therapy_day_seq";

    @DynamicPropertySource
    static void registerMongoProperties(DynamicPropertyRegistry registry) {
        String uri = System.getenv("SCHEDULER_TEST_MONGODB_URI");
        if (uri == null || uri.isBlank()) {
            throw new IllegalStateException(
                    "SCHEDULER_TEST_MONGODB_URI must be set to run SchedulerConcurrencyIntegrationTest."
            );
        }
        registry.add("spring.data.mongodb.uri", uri::trim);
    }

    @Autowired private MongoTemplate mongoTemplate;
    @Autowired private MongoOperations mongoOperations;
    @Autowired private MongoTransactionManager transactionManager;
    @Autowired private MongoDatabaseFactory mongoDatabaseFactory;

    @Autowired private SchedulingService schedulingService;
    @Autowired private MultiDayScheduleService multiDayScheduleService;
    @Autowired private TherapySessionService therapySessionService;

    @Autowired private UserRepository userRepository;
    @Autowired private PatientRepository patientRepository;
    @Autowired private TherapistRepository therapistRepository;
    @Autowired private UserSettingsRepository userSettingsRepository;
    @Autowired private RoomRepository roomRepository;
    @Autowired private TherapyRepository therapyRepository;
    @Autowired private TherapyDependencyRepository therapyDependencyRepository;
    @Autowired private TherapyPlanRepository therapyPlanRepository;
    @Autowired private TherapySessionRepository therapySessionRepository;
    @Autowired private NotificationRepository notificationRepository;

    private Patient synPatientA;
    private Patient synPatientB;
    private User synPatientUserA;
    private User synTherapistUser1;
    private Therapist synTherapist1;
    private Therapist synTherapist2;
    private Room synTherapyRoom;
    private Room synPanchakarmaRoom;
    private Room synSteamRoom;
    private Therapy thAbhyanga;
    private Therapy thSwedana;
    private Therapy thBasti;
    private Therapy thNasya;

    private void assertIsolatedTestDatabase() {
        String actualDbName = mongoTemplate.getDb().getName();
        if (!ISOLATED_DB_NAME.equals(actualDbName)) {
            throw new IllegalStateException(
                    "SAFETY ABORT: Integration tests must run exclusively against '"
                            + ISOLATED_DB_NAME + "' but connected to '" + actualDbName + "'."
            );
        }
    }

    @BeforeAll
    void setupIsolatedDatabaseAndIndexes() {
        assertIsolatedTestDatabase();

        // Reset only the isolated synthetic test database collections at suite start
        for (String col : List.of(
                "scheduling_fences", "scheduling_locks", "notifications", "therapy_sessions", "therapy_plans",
                "therapy_dependencies", "therapies", "rooms", "user_settings",
                "therapists", "patients", "users"
        )) {
            if (mongoTemplate.collectionExists(col)) {
                mongoTemplate.dropCollection(col);
            }
        }

        // Pre-create coordination collections cleanly; only scheduling_locks receives a TTL index on cleanupAt
        mongoTemplate.createCollection("scheduling_locks");
        mongoTemplate.createCollection("scheduling_fences");
        mongoTemplate.getCollection("scheduling_locks").createIndex(
                new Document("cleanupAt", 1),
                new IndexOptions()
                        .name("ttl_scheduling_locks_cleanup")
                        .expireAfter(0L, TimeUnit.SECONDS)
        );

        // Verify zero duplicate active plan-item keys before creating partial unique index
        List<TherapySession> existing = therapySessionRepository.findAll();
        assertTrue(existing.isEmpty(), "Isolated test DB must start clean");

        // Create partial unique index ONLY in ayursutra_scheduler_test
        mongoTemplate.getCollection("therapy_sessions").createIndex(
                new Document("therapyPlanId", 1)
                        .append("therapyId", 1)
                        .append("dayNumber", 1)
                        .append("sequenceOrder", 1),
                new IndexOptions()
                        .name(ACTIVE_PLAN_ITEM_INDEX)
                        .unique(true)
                        .partialFilterExpression(new Document("status",
                                new Document("$in", List.of("PLANNED", "SCHEDULED", "IN_PROGRESS", "COMPLETED"))))
        );

        // Non-unique query indexes in isolated test DB
        mongoTemplate.getCollection("therapy_sessions").createIndex(
                new Document("therapistId", 1).append("sessionDate", 1),
                new IndexOptions().name("idx_therapist_date")
        );
        mongoTemplate.getCollection("therapy_sessions").createIndex(
                new Document("roomId", 1).append("sessionDate", 1),
                new IndexOptions().name("idx_room_date")
        );

        seedSyntheticTestData();
    }

    @BeforeEach
    void verifyIsolationBeforeEach() {
        assertIsolatedTestDatabase();
    }

    private void seedSyntheticTestData() {
        synPatientUserA = new User();
        synPatientUserA.setFullName("Synthetic Patient Alpha");
        synPatientUserA.setEmail("syn-patient-a@test.local");
        synPatientUserA.setPassword("hashed-pass");
        synPatientUserA.setRole(Role.PATIENT);
        synPatientUserA.setEnabled(true);
        synPatientUserA = userRepository.save(synPatientUserA);

        User synPatientUserB = new User();
        synPatientUserB.setFullName("Synthetic Patient Beta");
        synPatientUserB.setEmail("syn-patient-b@test.local");
        synPatientUserB.setPassword("hashed-pass");
        synPatientUserB.setRole(Role.PATIENT);
        synPatientUserB.setEnabled(true);
        synPatientUserB = userRepository.save(synPatientUserB);

        synPatientA = new Patient();
        synPatientA.setUserId(synPatientUserA.getId());
        synPatientA.setFullName("Synthetic Patient Alpha");
        synPatientA.setEmail("syn-patient-a@test.local");
        synPatientA.setPhone("9000000001");
        synPatientA = patientRepository.save(synPatientA);

        synPatientB = new Patient();
        synPatientB.setUserId(synPatientUserB.getId());
        synPatientB.setFullName("Synthetic Patient Beta");
        synPatientB.setEmail("syn-patient-b@test.local");
        synPatientB.setPhone("9000000002");
        synPatientB = patientRepository.save(synPatientB);

        synTherapistUser1 = new User();
        synTherapistUser1.setFullName("Synthetic Therapist One");
        synTherapistUser1.setEmail("syn-ther-1@test.local");
        synTherapistUser1.setPassword("hashed-pass");
        synTherapistUser1.setRole(Role.THERAPIST);
        synTherapistUser1.setVerificationStatus(VerificationStatus.APPROVED);
        synTherapistUser1.setEnabled(true);
        synTherapistUser1 = userRepository.save(synTherapistUser1);

        User synTherapistUser2 = new User();
        synTherapistUser2.setFullName("Synthetic Therapist Two");
        synTherapistUser2.setEmail("syn-ther-2@test.local");
        synTherapistUser2.setPassword("hashed-pass");
        synTherapistUser2.setRole(Role.THERAPIST);
        synTherapistUser2.setVerificationStatus(VerificationStatus.APPROVED);
        synTherapistUser2.setEnabled(true);
        synTherapistUser2 = userRepository.save(synTherapistUser2);

        synTherapist1 = new Therapist();
        synTherapist1.setUserId(synTherapistUser1.getId());
        synTherapist1.setFullName("Synthetic Therapist One");
        synTherapist1.setEmail("syn-ther-1@test.local");
        synTherapist1.setSpecialization("Abhyanga");
        synTherapist1.setTherapySkills(List.of("Abhyanga", "Swedana", "Basti", "Nasya"));
        synTherapist1.setAvailable(true);
        synTherapist1 = therapistRepository.save(synTherapist1);

        synTherapist2 = new Therapist();
        synTherapist2.setUserId(synTherapistUser2.getId());
        synTherapist2.setFullName("Synthetic Therapist Two");
        synTherapist2.setEmail("syn-ther-2@test.local");
        synTherapist2.setSpecialization("Basti");
        synTherapist2.setTherapySkills(List.of("Basti", "Abhyanga", "Nasya"));
        synTherapist2.setAvailable(true);
        synTherapist2 = therapistRepository.save(synTherapist2);

        // Explicit UserSettings for Therapist 1; Therapist 2 intentionally has NO UserSettings
        UserSettings ther1Settings = UserSettings.builder()
                .userId(synTherapistUser1.getId())
                .workingHoursStart("08:00")
                .workingHoursEnd("20:00")
                .workingDays(List.of("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"))
                .build();
        userSettingsRepository.save(ther1Settings);

        synTherapyRoom = new Room();
        synTherapyRoom.setRoomNumber("SYN-TR-1");
        synTherapyRoom.setName("Synthetic Therapy Room");
        synTherapyRoom.setType(RoomType.THERAPY_ROOM);
        synTherapyRoom.setCapacity(2);
        synTherapyRoom.setActive(true);
        synTherapyRoom = roomRepository.save(synTherapyRoom);

        synPanchakarmaRoom = new Room();
        synPanchakarmaRoom.setRoomNumber("SYN-PK-1");
        synPanchakarmaRoom.setName("Synthetic Panchakarma Room");
        synPanchakarmaRoom.setType(RoomType.PANCHAKARMA_ROOM);
        synPanchakarmaRoom.setCapacity(1);
        synPanchakarmaRoom.setActive(true);
        synPanchakarmaRoom = roomRepository.save(synPanchakarmaRoom);

        synSteamRoom = new Room();
        synSteamRoom.setRoomNumber("SYN-ST-1");
        synSteamRoom.setName("Synthetic Steam Room");
        synSteamRoom.setType(RoomType.STEAM_ROOM);
        synSteamRoom.setCapacity(1);
        synSteamRoom.setActive(true);
        synSteamRoom = roomRepository.save(synSteamRoom);

        thAbhyanga = saveTherapy("Abhyanga", 60);
        thSwedana = saveTherapy("Swedana", 30);
        thBasti = saveTherapy("Basti", 45);
        thNasya = saveTherapy("Nasya", 30);
    }

    private Therapy saveTherapy(String name, int duration) {
        Therapy t = new Therapy();
        t.setName(name);
        t.setDurationMinutes(duration);
        t.setActive(true);
        return therapyRepository.save(t);
    }

    private SchedulingServiceImpl createIndependentSchedulerInstance() {
        SchedulingCoordinator freshCoordinator = new SchedulingCoordinator(mongoOperations);
        return new SchedulingServiceImpl(
                therapyPlanRepository,
                therapyRepository,
                therapistRepository,
                roomRepository,
                therapyDependencyRepository,
                therapySessionService,
                userSettingsRepository,
                userRepository,
                freshCoordinator,
                transactionManager,
                mongoDatabaseFactory
        );
    }

    @Test
    @Order(1)
    @DisplayName("Same-instance concurrent duplicate scheduling for the same plan item allows only 1 write and rejects the rest")
    void sameInstance_ConcurrentDuplicatePlanItemScheduling() throws Exception {
        TherapyPlan plan = new TherapyPlan();
        plan.setPatientId(synPatientA.getId());
        plan.setPlanName("Concurrent Same-Instance Plan");
        plan.setStartDate(LocalDate.of(2027, 1, 10));
        plan.setEndDate(LocalDate.of(2027, 1, 20));
        plan.setStatus("PLANNED");
        plan.setTherapies(List.of(new TherapyPlanItem(1, thAbhyanga.getId(), "Abhyanga", 55, 1)));
        plan = therapyPlanRepository.save(plan);

        final String planId = plan.getId();
        int threads = 4;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Object>> futures = new ArrayList<>();

        for (int i = 0; i < threads; i++) {
            futures.add(pool.submit((Callable<Object>) () -> {
                ready.countDown();
                go.await(5, TimeUnit.SECONDS);
                SchedulingRequest req = new SchedulingRequest();
                req.setTherapyPlanId(planId);
                req.setTherapyId(thAbhyanga.getId());
                req.setSessionDate(LocalDate.of(2027, 1, 10));
                req.setStartTime(LocalTime.of(9, 0));
                req.setDayNumber(1);
                req.setSequenceOrder(1);
                try {
                    return schedulingService.scheduleTherapy(req);
                } catch (BadRequestException ex) {
                    return ex;
                }
            }));
        }

        assertTrue(ready.await(5, TimeUnit.SECONDS));
        go.countDown();

        int successes = 0;
        int duplicateErrors = 0;
        for (Future<Object> f : futures) {
            Object res = f.get(20, TimeUnit.SECONDS);
            if (res instanceof SchedulingResponse sr && sr.isSuccess()) {
                successes++;
            } else if (res instanceof BadRequestException ex
                    && SchedulingErrorCode.DUPLICATE_SESSION.equals(ex.getErrorCode())) {
                duplicateErrors++;
            } else {
                fail("Unexpected concurrent outcome: " + res);
            }
        }
        pool.shutdownNow();

        assertEquals(1, successes, "Exactly one concurrent request must succeed");
        assertEquals(threads - 1, duplicateErrors, "Remaining concurrent requests must return DUPLICATE_SESSION");
        assertEquals(1, therapySessionRepository.findByTherapyPlanId(planId).size());
    }

    @Test
    @Order(2)
    @DisplayName("Cross-instance concurrent duplicate scheduling using independent service instances prevents duplicate persistence")
    void crossInstance_ConcurrentDuplicatePlanItemScheduling() throws Exception {
        SchedulingServiceImpl instanceA = createIndependentSchedulerInstance();
        SchedulingServiceImpl instanceB = createIndependentSchedulerInstance();

        TherapyPlan plan = new TherapyPlan();
        plan.setPatientId(synPatientA.getId());
        plan.setPlanName("Cross-Instance Duplicate Plan");
        plan.setStartDate(LocalDate.of(2027, 2, 10));
        plan.setEndDate(LocalDate.of(2027, 2, 20));
        plan.setStatus("PLANNED");
        plan.setTherapies(List.of(new TherapyPlanItem(1, thNasya.getId(), "Nasya", 35, 1)));
        plan = therapyPlanRepository.save(plan);

        final String planId = plan.getId();
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);

        List<Future<Object>> futures = new ArrayList<>();
        for (SchedulingServiceImpl instance : List.of(instanceA, instanceB)) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                go.await(5, TimeUnit.SECONDS);
                SchedulingRequest req = new SchedulingRequest();
                req.setTherapyPlanId(planId);
                req.setTherapyId(thNasya.getId());
                req.setSessionDate(LocalDate.of(2027, 2, 10));
                req.setStartTime(LocalTime.of(10, 0));
                req.setDayNumber(1);
                req.setSequenceOrder(1);
                try {
                    return instance.scheduleTherapy(req);
                } catch (BadRequestException ex) {
                    return ex;
                }
            }));
        }

        assertTrue(ready.await(5, TimeUnit.SECONDS));
        go.countDown();

        int successes = 0;
        int duplicateErrors = 0;
        for (Future<Object> f : futures) {
            Object res = f.get(20, TimeUnit.SECONDS);
            if (res instanceof SchedulingResponse sr && sr.isSuccess()) {
                successes++;
            } else if (res instanceof BadRequestException ex
                    && SchedulingErrorCode.DUPLICATE_SESSION.equals(ex.getErrorCode())) {
                duplicateErrors++;
            } else {
                fail("Unexpected cross-instance outcome: " + res);
            }
        }
        pool.shutdownNow();

        assertEquals(1, successes);
        assertEquals(1, duplicateErrors);
        assertEquals(1, therapySessionRepository.findByTherapyPlanId(planId).size());
    }

    @Test
    @Order(3)
    @DisplayName("Cross-instance concurrent therapist overlap check prevents double-booking the same therapist across different patients")
    void crossInstance_TherapistOverlapPrevention() throws Exception {
        SchedulingServiceImpl instanceA = createIndependentSchedulerInstance();
        SchedulingServiceImpl instanceB = createIndependentSchedulerInstance();

        TherapyPlan planA = new TherapyPlan();
        planA.setPatientId(synPatientA.getId());
        planA.setPlanName("Therapist Overlap Plan A");
        planA.setStartDate(LocalDate.of(2027, 3, 10));
        planA.setEndDate(LocalDate.of(2027, 3, 20));
        planA.setStatus("PLANNED");
        planA.setTherapies(List.of(new TherapyPlanItem(1, thAbhyanga.getId(), "Abhyanga", 60, 1)));
        planA = therapyPlanRepository.save(planA);

        TherapyPlan planB = new TherapyPlan();
        planB.setPatientId(synPatientB.getId());
        planB.setPlanName("Therapist Overlap Plan B");
        planB.setStartDate(LocalDate.of(2027, 3, 10));
        planB.setEndDate(LocalDate.of(2027, 3, 20));
        planB.setStatus("PLANNED");
        planB.setTherapies(List.of(new TherapyPlanItem(1, thAbhyanga.getId(), "Abhyanga", 60, 1)));
        planB = therapyPlanRepository.save(planB);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);

        final String planAId = planA.getId();
        final String planBId = planB.getId();

        Future<Object> f1 = pool.submit(() -> {
            ready.countDown();
            go.await(5, TimeUnit.SECONDS);
            SchedulingRequest req = new SchedulingRequest();
            req.setTherapyPlanId(planAId);
            req.setTherapyId(thAbhyanga.getId());
            req.setSessionDate(LocalDate.of(2027, 3, 12));
            req.setStartTime(LocalTime.of(10, 0));
            req.setTherapistId(synTherapist1.getId());
            req.setDayNumber(1);
            req.setSequenceOrder(1);
            try {
                return instanceA.scheduleTherapy(req);
            } catch (BadRequestException ex) {
                return ex;
            }
        });

        Future<Object> f2 = pool.submit(() -> {
            ready.countDown();
            go.await(5, TimeUnit.SECONDS);
            SchedulingRequest req = new SchedulingRequest();
            req.setTherapyPlanId(planBId);
            req.setTherapyId(thAbhyanga.getId());
            req.setSessionDate(LocalDate.of(2027, 3, 12));
            req.setStartTime(LocalTime.of(10, 30)); // Partial overlap with 10:00-11:00!
            req.setTherapistId(synTherapist1.getId());
            req.setDayNumber(1);
            req.setSequenceOrder(1);
            try {
                return instanceB.scheduleTherapy(req);
            } catch (BadRequestException ex) {
                return ex;
            }
        });

        assertTrue(ready.await(5, TimeUnit.SECONDS));
        go.countDown();

        Object r1 = f1.get(20, TimeUnit.SECONDS);
        Object r2 = f2.get(20, TimeUnit.SECONDS);
        pool.shutdownNow();

        int okCount = (r1 instanceof SchedulingResponse ? 1 : 0) + (r2 instanceof SchedulingResponse ? 1 : 0);
        int conflictCount = ((r1 instanceof BadRequestException e1 && SchedulingErrorCode.THERAPIST_UNAVAILABLE.equals(e1.getErrorCode())) ? 1 : 0)
                + ((r2 instanceof BadRequestException e2 && SchedulingErrorCode.THERAPIST_UNAVAILABLE.equals(e2.getErrorCode())) ? 1 : 0);

        assertEquals(1, okCount, "Only one therapist booking should succeed; got r1=" + r1 + ", r2=" + r2);
        assertEquals(1, conflictCount, "Second therapist booking must fail with THERAPIST_UNAVAILABLE");
    }

    @Test
    @Order(4)
    @DisplayName("Cross-instance concurrent room capacity check prevents double-booking a capacity-1 room across different patients and therapists")
    void crossInstance_RoomOverlapPrevention() throws Exception {
        SchedulingServiceImpl instanceA = createIndependentSchedulerInstance();
        SchedulingServiceImpl instanceB = createIndependentSchedulerInstance();

        TherapyPlan planA = new TherapyPlan();
        planA.setPatientId(synPatientA.getId());
        planA.setPlanName("Room Overlap Plan A");
        planA.setStartDate(LocalDate.of(2027, 4, 10));
        planA.setEndDate(LocalDate.of(2027, 4, 20));
        planA.setStatus("PLANNED");
        planA.setTherapies(List.of(new TherapyPlanItem(1, thBasti.getId(), "Basti", 45, 1)));
        planA = therapyPlanRepository.save(planA);

        TherapyPlan planB = new TherapyPlan();
        planB.setPatientId(synPatientB.getId());
        planB.setPlanName("Room Overlap Plan B");
        planB.setStartDate(LocalDate.of(2027, 4, 10));
        planB.setEndDate(LocalDate.of(2027, 4, 20));
        planB.setStatus("PLANNED");
        planB.setTherapies(List.of(new TherapyPlanItem(1, thBasti.getId(), "Basti", 45, 1)));
        planB = therapyPlanRepository.save(planB);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);

        final String planAId = planA.getId();
        final String planBId = planB.getId();

        Future<Object> f1 = pool.submit(() -> {
            ready.countDown();
            go.await(5, TimeUnit.SECONDS);
            SchedulingRequest req = new SchedulingRequest();
            req.setTherapyPlanId(planAId);
            req.setTherapyId(thBasti.getId());
            req.setSessionDate(LocalDate.of(2027, 4, 15));
            req.setStartTime(LocalTime.of(14, 0));
            req.setTherapistId(synTherapist1.getId());
            req.setRoomId(synPanchakarmaRoom.getId());
            req.setDayNumber(1);
            req.setSequenceOrder(1);
            try {
                return instanceA.scheduleTherapy(req);
            } catch (BadRequestException ex) {
                return ex;
            }
        });

        Future<Object> f2 = pool.submit(() -> {
            ready.countDown();
            go.await(5, TimeUnit.SECONDS);
            SchedulingRequest req = new SchedulingRequest();
            req.setTherapyPlanId(planBId);
            req.setTherapyId(thBasti.getId());
            req.setSessionDate(LocalDate.of(2027, 4, 15));
            req.setStartTime(LocalTime.of(14, 15)); // Partial overlap with 14:00-14:45 in capacity-1 room
            req.setTherapistId(synTherapist2.getId());
            req.setRoomId(synPanchakarmaRoom.getId());
            req.setDayNumber(1);
            req.setSequenceOrder(1);
            try {
                return instanceB.scheduleTherapy(req);
            } catch (BadRequestException ex) {
                return ex;
            }
        });

        assertTrue(ready.await(5, TimeUnit.SECONDS));
        go.countDown();

        Object r1 = f1.get(20, TimeUnit.SECONDS);
        Object r2 = f2.get(20, TimeUnit.SECONDS);
        pool.shutdownNow();

        int okCount = (r1 instanceof SchedulingResponse ? 1 : 0) + (r2 instanceof SchedulingResponse ? 1 : 0);
        int conflictCount = ((r1 instanceof BadRequestException e1 && SchedulingErrorCode.ROOM_UNAVAILABLE.equals(e1.getErrorCode())) ? 1 : 0)
                + ((r2 instanceof BadRequestException e2 && SchedulingErrorCode.ROOM_UNAVAILABLE.equals(e2.getErrorCode())) ? 1 : 0);

        assertEquals(1, okCount, "Only one capacity-1 room booking should succeed; got r1=" + r1 + ", r2=" + r2);
        assertEquals(1, conflictCount, "Second room booking must fail with ROOM_UNAVAILABLE");
    }

    @Test
    @Order(5)
    @DisplayName("Live replica-set multi-day rollback, retry, COMPLETED duplicate blocking, CANCELLED/SKIPPED rescheduling, cross-midnight persistence, and User-ID notifications")
    void liveReplicaSet_RollbackRetryIndexExclusionAndSync() {
        TherapyPlan plan = new TherapyPlan();
        plan.setPatientId(synPatientA.getId());
        plan.setPlanName("Multi-Day Rollback & Sync Plan");
        plan.setStartDate(LocalDate.of(2027, 5, 1));
        plan.setEndDate(LocalDate.of(2027, 5, 10));
        plan.setStatus("PLANNED");
        plan.setTherapies(List.of(
                new TherapyPlanItem(1, thAbhyanga.getId(), "Abhyanga", 70, 1),
                new TherapyPlanItem(1, thSwedana.getId(), "Swedana", 35, 2)
        ));
        plan = therapyPlanRepository.save(plan);

        // Temporarily deactivate steam room so final session fails
        synSteamRoom.setActive(false);
        roomRepository.save(synSteamRoom);

        long notificationsBeforeFail = notificationRepository.count();

        MultiDayScheduleRequest failingBatch = new MultiDayScheduleRequest(
                plan.getId(),
                List.of(
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                thAbhyanga.getId(), LocalDate.of(2027, 5, 1), LocalTime.of(9, 0),
                                synTherapist1.getId(), synTherapyRoom.getId(), null, 1, 1),
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                thSwedana.getId(), LocalDate.of(2027, 5, 1), LocalTime.of(10, 25),
                                synTherapist1.getId(), null, null, 1, 2)
                )
        );

        BadRequestException roomFail = assertThrows(BadRequestException.class,
                () -> multiDayScheduleService.generateSchedule(failingBatch));
        assertEquals(SchedulingErrorCode.ROOM_UNAVAILABLE, roomFail.getErrorCode());
        assertTrue(therapySessionRepository.findByTherapyPlanId(plan.getId()).isEmpty(),
                "Failed batch must leave zero sessions persisted");
        assertEquals(notificationsBeforeFail, notificationRepository.count(),
                "Failed batch must emit zero notifications");

        // Re-enable steam room and retry cleanly
        synSteamRoom.setActive(true);
        roomRepository.save(synSteamRoom);

        MultiDayScheduleResponse okBatch = multiDayScheduleService.generateSchedule(failingBatch);
        assertTrue(okBatch.isSuccess());
        assertEquals(2, okBatch.getTotalSessionsCreated());
        assertEquals(70, okBatch.getSessions().get(0).getPlannedDurationMinutes());
        assertEquals(35, okBatch.getSessions().get(1).getPlannedDurationMinutes());

        // Verify notifications were addressed to User.id (NOT Patient.id or Therapist.id)
        List<Notification> patientUserNotifs = notificationRepository.findByRecipientIdOrderByCreatedAtDesc(synPatientUserA.getId());
        assertFalse(patientUserNotifs.isEmpty(), "Patient notification must resolve to User.id");
        assertTrue(notificationRepository.findByRecipientIdOrderByCreatedAtDesc(synPatientA.getId()).isEmpty(),
                "Notifications must never be addressed to Patient entity ID");
        assertFalse(notificationRepository.findByRecipientIdOrderByCreatedAtDesc(synTherapistUser1.getId()).isEmpty(),
                "Therapist notification must resolve to Therapist User.id");

        // Mark session 1 COMPLETED -> plan becomes IN_PROGRESS, and COMPLETED item stays duplicate-protected
        String sess1Id = okBatch.getSessions().get(0).getId();
        String sess2Id = okBatch.getSessions().get(1).getId();
        therapySessionService.updateSessionStatus(sess1Id, "COMPLETED", "Session 1 finished");
        assertEquals("IN_PROGRESS", therapyPlanRepository.findById(plan.getId()).orElseThrow().getStatus());

        SchedulingRequest reschedCompleted = new SchedulingRequest();
        reschedCompleted.setTherapyPlanId(plan.getId());
        reschedCompleted.setTherapyId(thAbhyanga.getId());
        reschedCompleted.setSessionDate(LocalDate.of(2027, 5, 2));
        reschedCompleted.setStartTime(LocalTime.of(9, 0));
        reschedCompleted.setDayNumber(1);
        reschedCompleted.setSequenceOrder(1);
        BadRequestException completedDupEx = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleTherapy(reschedCompleted));
        assertEquals(SchedulingErrorCode.DUPLICATE_SESSION, completedDupEx.getErrorCode());

        // Cancel session 2 -> partial index excludes CANCELLED so Day 1 Seq 2 can be safely rescheduled
        therapySessionService.updateSessionStatus(sess2Id, "CANCELLED", "Patient requested reschedule");
        SchedulingRequest reschedCancelled = new SchedulingRequest();
        reschedCancelled.setTherapyPlanId(plan.getId());
        reschedCancelled.setTherapyId(thSwedana.getId());
        reschedCancelled.setSessionDate(LocalDate.of(2027, 5, 1));
        reschedCancelled.setStartTime(LocalTime.of(11, 0));
        reschedCancelled.setTherapistId(synTherapist1.getId());
        reschedCancelled.setRoomId(synSteamRoom.getId());
        reschedCancelled.setDayNumber(1);
        reschedCancelled.setSequenceOrder(2);
        SchedulingResponse rescheduledOk = schedulingService.scheduleTherapy(reschedCancelled);
        assertTrue(rescheduledOk.isSuccess());

        // Cross-midnight persistence test with Therapist 2 (no UserSettings -> no artificial 09:00-18:00 restriction)
        TherapyPlan nightPlan = new TherapyPlan();
        nightPlan.setPatientId(synPatientB.getId());
        nightPlan.setPlanName("Cross-Midnight Plan");
        nightPlan.setStartDate(LocalDate.of(2027, 5, 5));
        nightPlan.setEndDate(LocalDate.of(2027, 5, 10));
        nightPlan.setStatus("PLANNED");
        nightPlan.setTherapies(List.of(new TherapyPlanItem(1, thAbhyanga.getId(), "Abhyanga", 60, 1)));
        nightPlan = therapyPlanRepository.save(nightPlan);

        SchedulingRequest nightReq = new SchedulingRequest();
        nightReq.setTherapyPlanId(nightPlan.getId());
        nightReq.setTherapyId(thAbhyanga.getId());
        nightReq.setSessionDate(LocalDate.of(2027, 5, 5));
        nightReq.setStartTime(LocalTime.of(23, 30));
        nightReq.setTherapistId(synTherapist2.getId());
        nightReq.setRoomId(synTherapyRoom.getId());
        nightReq.setDayNumber(1);
        nightReq.setSequenceOrder(1);

        SchedulingResponse nightOk = schedulingService.scheduleTherapy(nightReq);
        assertTrue(nightOk.isSuccess());
        assertEquals(LocalTime.of(0, 30), nightOk.getSession().getEndTime());
    }

    @Test
    @Order(6)
    @DisplayName("Atomic fencing barrier rejects stale-lease Instance A after Instance B acquires fence=2 and commits")
    void atomicFencingBarrier_RejectsStaleHolderCommitWithZeroStaleWrites() throws Exception {
        TherapyPlan fencePlan = new TherapyPlan();
        fencePlan.setPatientId(synPatientA.getId());
        fencePlan.setPlanName("Fencing Token Safety Plan");
        fencePlan.setStartDate(LocalDate.of(2027, 6, 1));
        fencePlan.setEndDate(LocalDate.of(2027, 6, 10));
        fencePlan.setStatus("PLANNED");
        fencePlan.setTherapies(List.of(
                new TherapyPlanItem(1, thAbhyanga.getId(), "Abhyanga", 60, 1),
                new TherapyPlanItem(1, thSwedana.getId(), "Swedana", 35, 2)
        ));
        final TherapyPlan savedFencePlan = therapyPlanRepository.save(fencePlan);
        final String planLockKey = "plan:" + savedFencePlan.getId();

        // Instance A: short 1200ms lease with renewal disabled so lease expires deterministically while paused
        SchedulingCoordinator coordA = new SchedulingCoordinator(mongoOperations, 1200L, 0L, 5000L);
        SchedulingCoordinator coordB = new SchedulingCoordinator(mongoOperations, 5000L, 0L, 5000L);

        SchedulingServiceImpl instanceB = new SchedulingServiceImpl(
                therapyPlanRepository, therapyRepository, therapistRepository, roomRepository,
                therapyDependencyRepository, therapySessionService,
                userSettingsRepository, userRepository, coordB, transactionManager, mongoDatabaseFactory
        );

        CountDownLatch instanceAAcquiredFence1 = new CountDownLatch(1);
        CountDownLatch instanceBCommittedFence2 = new CountDownLatch(1);
        AtomicLong observedFenceA = new AtomicLong(-1);
        AtomicReference<Throwable> staleCommitError = new AtomicReference<>();

        ExecutorService exec = Executors.newSingleThreadExecutor();
        Future<?> futureA = exec.submit(() -> {
            try {
                coordA.executeWithLocks(List.of(planLockKey), () -> {
                    observedFenceA.set(coordA.getCurrentFenceForKey(planLockKey));
                    instanceAAcquiredFence1.countDown();
                    try {
                        assertTrue(instanceBCommittedFence2.await(20, TimeUnit.SECONDS));
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }

                    // Stale holder resumes and attempts a real MongoDB transactional write + fencing assertion
                    try {
                        TransactionTemplate tx = new TransactionTemplate(transactionManager);
                        tx.executeWithoutResult(status -> {
                            TherapySessionRequest staleReq = new TherapySessionRequest();
                            staleReq.setTherapyPlanId(savedFencePlan.getId());
                            staleReq.setPatientId(synPatientA.getId());
                            staleReq.setTherapistId(synTherapist1.getId());
                            staleReq.setRoomId(synSteamRoom.getId());
                            staleReq.setTherapyId(thSwedana.getId());
                            staleReq.setTherapyName("Swedana");
                            staleReq.setDayNumber(1);
                            staleReq.setSequenceOrder(2);
                            staleReq.setSessionDate(LocalDate.of(2027, 6, 1));
                            staleReq.setStartTime(LocalTime.of(9, 0));
                            staleReq.setEndTime(LocalTime.of(9, 35));
                            staleReq.setPlannedDurationMinutes(35);
                            staleReq.setStatus(TherapySessionStatus.PLANNED);
                            therapySessionService.createSession(staleReq, false);

                            coordA.assertActiveLeaseAndAdvanceFences();
                        });
                    } catch (Throwable t) {
                        staleCommitError.set(t);
                    }
                    return null;
                });
            } catch (Throwable outer) {
                if (staleCommitError.get() == null) {
                    staleCommitError.set(outer);
                }
            }
        });

        assertTrue(instanceAAcquiredFence1.await(10, TimeUnit.SECONDS));
        assertEquals(1L, observedFenceA.get(), "Instance A must acquire fence 1");

        // Wait past Instance A's 1200ms lease expiry on Atlas server clock
        Thread.sleep(1600);

        // Instance B acquires fence 2 for the same plan key and commits cleanly
        SchedulingRequest reqB = new SchedulingRequest();
        reqB.setTherapyPlanId(savedFencePlan.getId());
        reqB.setTherapyId(thAbhyanga.getId());
        reqB.setSessionDate(LocalDate.of(2027, 6, 1));
        reqB.setStartTime(LocalTime.of(9, 0));
        reqB.setTherapistId(synTherapist1.getId());
        reqB.setRoomId(synTherapyRoom.getId());
        reqB.setDayNumber(1);
        reqB.setSequenceOrder(1);

        SchedulingResponse resB = instanceB.scheduleTherapy(reqB);
        assertTrue(resB.isSuccess(), "Instance B must succeed cleanly after Instance A lease expired");
        instanceBCommittedFence2.countDown();

        futureA.get(20, TimeUnit.SECONDS);
        exec.shutdownNow();

        Throwable thrown = staleCommitError.get();
        assertNotNull(thrown, "Stale Instance A commit MUST be rejected");
        assertInstanceOf(SchedulingConflictException.class, thrown);
        assertEquals(SchedulingErrorCode.SCHEDULER_BUSY, ((SchedulingConflictException) thrown).getErrorCode());

        // Verify zero stale writes persisted: only Instance B's 09:00 session exists
        List<TherapySession> persisted = therapySessionRepository.findByTherapyPlanId(savedFencePlan.getId());
        assertEquals(1, persisted.size(), "Only Instance B's session may be committed");
        assertEquals(LocalTime.of(9, 0), persisted.get(0).getStartTime());
        assertEquals(synTherapist1.getId(), persisted.get(0).getTherapistId());

        Document fenceDoc = mongoTemplate.getCollection("scheduling_fences")
                .find(new Document("_id", planLockKey))
                .first();
        assertNotNull(fenceDoc);
        assertEquals(2L, fenceDoc.getLong("lastIssuedFence"));
        assertEquals(2L, fenceDoc.getLong("lastCommittedFence"));
    }

    @Test
    @Order(7)
    @DisplayName("Lease renewal sustains long-running ops past base TTL, and TTL cleanup index stays scoped to scheduling_locks")
    void leaseRenewalAndCleanupIndexSeparation() throws Exception {
        // Verify TTL index on scheduling_locks and ABSENCE of TTL index on scheduling_fences
        List<Document> lockIndexes = mongoTemplate.getCollection("scheduling_locks").listIndexes().into(new ArrayList<>());
        boolean hasTtlCleanupIndex = lockIndexes.stream().anyMatch(idx ->
                "ttl_scheduling_locks_cleanup".equals(idx.getString("name"))
                        && Long.valueOf(0L).equals(((Number) idx.get("expireAfterSeconds")).longValue())
        );
        assertTrue(hasTtlCleanupIndex, "scheduling_locks must have ttl_scheduling_locks_cleanup TTL index");

        List<Document> fenceIndexes = mongoTemplate.getCollection("scheduling_fences").listIndexes().into(new ArrayList<>());
        assertFalse(fenceIndexes.stream().anyMatch(idx -> idx.containsKey("expireAfterSeconds")),
                "scheduling_fences must NEVER have a TTL index");

        String key = "plan:lease-renewal-test";
        SchedulingCoordinator renewingCoord = new SchedulingCoordinator(mongoOperations, 1800L, 450L, 6000L);
        SchedulingCoordinator contenderCoord = new SchedulingCoordinator(mongoOperations, 3000L, 0L, 6000L);

        AtomicBoolean holderActive = new AtomicBoolean(false);
        AtomicBoolean contenderOverlapped = new AtomicBoolean(false);
        AtomicBoolean contenderSucceededAfterRelease = new AtomicBoolean(false);
        AtomicReference<Date> initialAcquiredAt = new AtomicReference<>();
        AtomicReference<Date> renewedLastRenewedAt = new AtomicReference<>();
        AtomicReference<Date> renewedCleanupAt = new AtomicReference<>();

        CountDownLatch holderEnteredLatch = new CountDownLatch(1);
        ExecutorService exec = Executors.newFixedThreadPool(2);

        Future<?> holderFuture = exec.submit(() -> renewingCoord.executeWithLocks(List.of(key), () -> {
            holderActive.set(true);
            Document initialDoc = mongoTemplate.getCollection("scheduling_locks")
                    .find(new Document("_id", key)).first();
            assertNotNull(initialDoc);
            initialAcquiredAt.set(initialDoc.getDate("acquiredAt"));
            holderEnteredLatch.countDown();
            try {
                Thread.sleep(3000);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            Document afterRenewDoc = mongoTemplate.getCollection("scheduling_locks")
                    .find(new Document("_id", key)).first();
            assertNotNull(afterRenewDoc);
            renewedLastRenewedAt.set(afterRenewDoc.getDate("lastRenewedAt"));
            renewedCleanupAt.set(afterRenewDoc.getDate("cleanupAt"));
            holderActive.set(false);
            return null;
        }));

        assertTrue(holderEnteredLatch.await(10, TimeUnit.SECONDS));

        Future<?> contenderFuture = exec.submit(() -> contenderCoord.executeWithLocks(List.of(key), () -> {
            if (holderActive.get()) {
                contenderOverlapped.set(true);
            }
            contenderSucceededAfterRelease.set(true);
            return null;
        }));

        holderFuture.get(15, TimeUnit.SECONDS);
        contenderFuture.get(15, TimeUnit.SECONDS);
        exec.shutdownNow();

        assertFalse(contenderOverlapped.get(), "Renewed active lease must block contenders past original 1800ms TTL");
        assertTrue(contenderSucceededAfterRelease.get(), "Contender must acquire cleanly once active holder releases");
        assertNotNull(initialAcquiredAt.get());
        assertNotNull(renewedLastRenewedAt.get());
        assertTrue(renewedLastRenewedAt.get().after(initialAcquiredAt.get()),
                "Lease renewal must advance lastRenewedAt on MongoDB server clock");
        assertNotNull(renewedCleanupAt.get());
        assertTrue(renewedCleanupAt.get().after(Date.from(Instant.now().plusSeconds(3600))),
                "Active lease cleanupAt must stay far in the future");
    }

    @Test
    @Order(8)
    @DisplayName("Permanent monotonic fencing survives scheduling_locks document removal")
    void permanentFenceMonotonicity_SurvivesLockDocumentDeletion() {
        String key = "plan:monotonic-fence-persistence";
        SchedulingCoordinator coord = new SchedulingCoordinator(mongoOperations, 4000L, 0L, 4000L);

        long fence1 = coord.executeWithLocks(List.of(key), () -> coord.getCurrentFenceForKey(key));
        long fence2 = coord.executeWithLocks(List.of(key), () -> coord.getCurrentFenceForKey(key));
        assertTrue(fence2 > fence1);

        // Simulate TTL cleanup removing expired scheduling_locks doc completely
        mongoTemplate.getCollection("scheduling_locks").deleteMany(new Document("_id", key));
        assertNull(mongoTemplate.getCollection("scheduling_locks").find(new Document("_id", key)).first());

        long fence3 = coord.executeWithLocks(List.of(key), () -> coord.getCurrentFenceForKey(key));
        assertEquals(fence2 + 1, fence3, "Fencing token must never reset to 1 after lock doc cleanup");
    }

    @Test
    @Order(9)
    @DisplayName("Crashed-lock takeover, simultaneous multi-day batch scheduling across independent instances, and SCHEDULER_BUSY timeout")
    void crashedLockTakeover_ConcurrentMultiDay_AndTimeout() throws Exception {
        // 1. Seed expired orphaned lock ("dead pod") and verify atomic takeover succeeds
        TherapyPlan crashPlan = new TherapyPlan();
        crashPlan.setPatientId(synPatientB.getId());
        crashPlan.setPlanName("Crash Recovery Plan");
        crashPlan.setStartDate(LocalDate.of(2027, 6, 10));
        crashPlan.setEndDate(LocalDate.of(2027, 6, 15));
        crashPlan.setStatus("PLANNED");
        crashPlan.setTherapies(List.of(new TherapyPlanItem(1, thAbhyanga.getId(), "Abhyanga", 60, 1)));
        crashPlan = therapyPlanRepository.save(crashPlan);

        Date pastTime = Date.from(Instant.now().minusSeconds(120));
        mongoTemplate.getCollection("scheduling_locks").insertOne(
                new Document("_id", "plan:" + crashPlan.getId())
                        .append("lockToken", "dead-instance-token")
                        .append("acquiredAt", pastTime)
                        .append("expiresAt", pastTime)
                        .append("lastRenewedAt", pastTime)
                        .append("cleanupAt", Date.from(Instant.now().plusSeconds(3600)))
        );

        SchedulingRequest recoverReq = new SchedulingRequest();
        recoverReq.setTherapyPlanId(crashPlan.getId());
        recoverReq.setTherapyId(thAbhyanga.getId());
        recoverReq.setSessionDate(LocalDate.of(2027, 6, 10));
        recoverReq.setStartTime(LocalTime.of(10, 0));
        recoverReq.setTherapistId(synTherapist2.getId());
        recoverReq.setRoomId(synTherapyRoom.getId());
        recoverReq.setDayNumber(1);
        recoverReq.setSequenceOrder(1);

        SchedulingResponse recovered = schedulingService.scheduleTherapy(recoverReq);
        assertTrue(recovered.isSuccess());

        // 2. Concurrent Multi-Day Batches across two independent MultiDayScheduleServiceImpl instances
        TherapyPlan batchPlan = new TherapyPlan();
        batchPlan.setPatientId(synPatientB.getId());
        batchPlan.setPlanName("Concurrent Multi-Day Batch Plan");
        batchPlan.setStartDate(LocalDate.of(2027, 6, 20));
        batchPlan.setEndDate(LocalDate.of(2027, 6, 28));
        batchPlan.setStatus("PLANNED");
        batchPlan.setTherapies(List.of(
                new TherapyPlanItem(1, thAbhyanga.getId(), "Abhyanga", 60, 1),
                new TherapyPlanItem(2, thSwedana.getId(), "Swedana", 35, 1)
        ));
        batchPlan = therapyPlanRepository.save(batchPlan);

        SchedulingCoordinator coord1 = new SchedulingCoordinator(mongoOperations, 10_000L, 3000L, 10_000L);
        SchedulingCoordinator coord2 = new SchedulingCoordinator(mongoOperations, 10_000L, 3000L, 10_000L);
        SchedulingServiceImpl s1 = new SchedulingServiceImpl(
                therapyPlanRepository, therapyRepository, therapistRepository, roomRepository,
                therapyDependencyRepository, therapySessionService,
                userSettingsRepository, userRepository, coord1, transactionManager, mongoDatabaseFactory
        );
        SchedulingServiceImpl s2 = new SchedulingServiceImpl(
                therapyPlanRepository, therapyRepository, therapistRepository, roomRepository,
                therapyDependencyRepository, therapySessionService,
                userSettingsRepository, userRepository, coord2, transactionManager, mongoDatabaseFactory
        );
        MultiDayScheduleServiceImpl multi1 = new MultiDayScheduleServiceImpl(
                therapyPlanRepository, s1, therapySessionService, transactionManager, mongoDatabaseFactory, coord1);
        MultiDayScheduleServiceImpl multi2 = new MultiDayScheduleServiceImpl(
                therapyPlanRepository, s2, therapySessionService, transactionManager, mongoDatabaseFactory, coord2);

        MultiDayScheduleRequest batchReq = new MultiDayScheduleRequest(
                batchPlan.getId(),
                List.of(
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                thAbhyanga.getId(), LocalDate.of(2027, 6, 20), LocalTime.of(9, 0),
                                synTherapist1.getId(), synTherapyRoom.getId(), null, 1, 1),
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                thSwedana.getId(), LocalDate.of(2027, 6, 21), LocalTime.of(9, 0),
                                synTherapist1.getId(), synSteamRoom.getId(), null, 2, 1)
                )
        );

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Object>> outcomes = pool.invokeAll(List.of(
                () -> {
                    ready.countDown();
                    start.await(5, TimeUnit.SECONDS);
                    try {
                        return multi1.generateSchedule(batchReq);
                    } catch (Exception ex) {
                        return ex;
                    }
                },
                () -> {
                    ready.countDown();
                    start.await(5, TimeUnit.SECONDS);
                    try {
                        return multi2.generateSchedule(batchReq);
                    } catch (Exception ex) {
                        return ex;
                    }
                }
        ), 30, TimeUnit.SECONDS);
        start.countDown();

        int batchSuccess = 0;
        int batchDupFail = 0;
        for (Future<Object> f : outcomes) {
            Object val = f.get();
            if (val instanceof MultiDayScheduleResponse res && res.isSuccess()) {
                batchSuccess++;
            } else if (val instanceof BadRequestException bre
                    && SchedulingErrorCode.DUPLICATE_SESSION.equals(bre.getErrorCode())) {
                batchDupFail++;
            } else {
                fail("Unexpected concurrent multi-day outcome: " + val);
            }
        }
        assertEquals(1, batchSuccess, "Exactly one multi-day batch must win");
        assertEquals(1, batchDupFail, "Second multi-day batch must fail with DUPLICATE_SESSION");
        assertEquals(2, therapySessionRepository.findByTherapyPlanId(batchPlan.getId()).size(),
                "Winning multi-day batch must persist exactly 2 sessions with zero duplicates");

        // 3. Lock acquisition timeout throws SchedulingConflictException (SCHEDULER_BUSY) and retry succeeds
        String timeoutKey = "plan:timeout-key";
        SchedulingCoordinator longHolder = new SchedulingCoordinator(mongoOperations, 5000L, 0L, 5000L);
        SchedulingCoordinator impatientContender = new SchedulingCoordinator(mongoOperations, 5000L, 0L, 250L);

        CountDownLatch holderLocked = new CountDownLatch(1);
        CountDownLatch contentionTested = new CountDownLatch(1);
        Future<?> holdFuture = pool.submit(() -> longHolder.executeWithLocks(List.of(timeoutKey), () -> {
            holderLocked.countDown();
            try {
                contentionTested.await(10, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            return null;
        }));

        assertTrue(holderLocked.await(10, TimeUnit.SECONDS));
        SchedulingConflictException timeoutEx = assertThrows(SchedulingConflictException.class,
                () -> impatientContender.executeWithLocks(List.of(timeoutKey), () -> "blocked"));
        assertEquals(SchedulingErrorCode.SCHEDULER_BUSY, timeoutEx.getErrorCode());
        contentionTested.countDown();
        holdFuture.get(10, TimeUnit.SECONDS);
        pool.shutdownNow();

        assertTrue(impatientContender.executeWithLocks(List.of(timeoutKey), () -> true));
    }

    @Test
    @Order(10)
    @DisplayName("Direct POST / PUT / PATCH scheduling enforces coordinated validation, rollback safety, and reactivation guards on Atlas")
    void directSessionWrites_EnforceCoordinatedValidationOnAtlas() {
        TherapyPlan directPlan = new TherapyPlan();
        directPlan.setPatientId(synPatientA.getId());
        directPlan.setPlanName("Direct API Guard Plan");
        directPlan.setStartDate(LocalDate.of(2027, 7, 1));
        directPlan.setEndDate(LocalDate.of(2027, 7, 10));
        directPlan.setStatus("PLANNED");
        directPlan.setTherapies(List.of(
                new TherapyPlanItem(1, thAbhyanga.getId(), "Abhyanga", 60, 1),
                new TherapyPlanItem(1, thSwedana.getId(), "Swedana", 35, 2)
        ));
        directPlan = therapyPlanRepository.save(directPlan);

        TherapySessionRequest postReq1 = new TherapySessionRequest();
        postReq1.setTherapyPlanId(directPlan.getId());
        postReq1.setPatientId(synPatientA.getId());
        postReq1.setTherapyId(thAbhyanga.getId());
        postReq1.setTherapyName("Abhyanga");
        postReq1.setTherapistId(synTherapist1.getId());
        postReq1.setRoomId(synTherapyRoom.getId());
        postReq1.setDayNumber(1);
        postReq1.setSequenceOrder(1);
        postReq1.setSessionDate(LocalDate.of(2027, 7, 1));
        postReq1.setStartTime(LocalTime.of(9, 0));
        postReq1.setPlannedDurationMinutes(60);

        TherapySessionResponse created1 = schedulingService.scheduleDirectSession(postReq1);
        assertNotNull(created1.getId());

        // Second direct POST on same plan item must reject DUPLICATE_SESSION
        BadRequestException dupPost = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleDirectSession(postReq1));
        assertEquals(SchedulingErrorCode.DUPLICATE_SESSION, dupPost.getErrorCode());

        // Create Seq 2 at 10:15
        TherapySessionRequest postReq2 = new TherapySessionRequest();
        postReq2.setTherapyPlanId(directPlan.getId());
        postReq2.setPatientId(synPatientA.getId());
        postReq2.setTherapyId(thSwedana.getId());
        postReq2.setTherapyName("Swedana");
        postReq2.setTherapistId(synTherapist1.getId());
        postReq2.setRoomId(synSteamRoom.getId());
        postReq2.setDayNumber(1);
        postReq2.setSequenceOrder(2);
        postReq2.setSessionDate(LocalDate.of(2027, 7, 1));
        postReq2.setStartTime(LocalTime.of(10, 15));
        postReq2.setPlannedDurationMinutes(35);

        TherapySessionResponse created2 = schedulingService.scheduleDirectSession(postReq2);

        // Moving Seq 2 via PUT to overlap Seq 1 at 09:30 must be rejected cleanly
        TherapySessionRequest overlapPut = new TherapySessionRequest();
        overlapPut.setTherapyPlanId(directPlan.getId());
        overlapPut.setPatientId(synPatientA.getId());
        overlapPut.setTherapyId(thSwedana.getId());
        overlapPut.setTherapyName("Swedana");
        overlapPut.setTherapistId(synTherapist1.getId());
        overlapPut.setRoomId(synSteamRoom.getId());
        overlapPut.setDayNumber(1);
        overlapPut.setSequenceOrder(2);
        overlapPut.setSessionDate(LocalDate.of(2027, 7, 1));
        overlapPut.setStartTime(LocalTime.of(9, 30));
        overlapPut.setPlannedDurationMinutes(35);
        overlapPut.setStatus(TherapySessionStatus.SCHEDULED);

        BadRequestException putConflict = assertThrows(BadRequestException.class,
                () -> schedulingService.updateDirectSession(created2.getId(), overlapPut));
        assertEquals(SchedulingErrorCode.INVALID_SEQUENCE, putConflict.getErrorCode());

        // Cancel Seq 2 via direct PATCH, schedule replacement for Seq 2, then attempting to reactivate original Seq 2 must be rejected!
        TherapySessionResponse cancelled = schedulingService.updateDirectSessionStatus(created2.getId(), "CANCELLED", "Deferred");
        assertEquals(TherapySessionStatus.CANCELLED, cancelled.getStatus());

        TherapySessionRequest replacementPost2 = new TherapySessionRequest();
        replacementPost2.setTherapyPlanId(directPlan.getId());
        replacementPost2.setPatientId(synPatientA.getId());
        replacementPost2.setTherapyId(thSwedana.getId());
        replacementPost2.setTherapyName("Swedana");
        replacementPost2.setTherapistId(synTherapist1.getId());
        replacementPost2.setRoomId(synSteamRoom.getId());
        replacementPost2.setDayNumber(1);
        replacementPost2.setSequenceOrder(2);
        replacementPost2.setSessionDate(LocalDate.of(2027, 7, 1));
        replacementPost2.setStartTime(LocalTime.of(11, 0));
        replacementPost2.setPlannedDurationMinutes(35);
        schedulingService.scheduleDirectSession(replacementPost2);

        BadRequestException reactivateDup = assertThrows(BadRequestException.class,
                () -> schedulingService.updateDirectSessionStatus(created2.getId(), "SCHEDULED", "Accidental reactivation"));
        assertEquals(SchedulingErrorCode.DUPLICATE_SESSION, reactivateDup.getErrorCode());
    }

    @Test
    @Order(11)
    @DisplayName("Fail-closed on Atlas: missing transaction manager aborts scheduling with zero partial writes")
    void failClosedWithoutTransactionManager_WritesZeroSessionsOnAtlas() {
        TherapyPlan failClosedPlan = new TherapyPlan();
        failClosedPlan.setPatientId(synPatientB.getId());
        failClosedPlan.setPlanName("Fail Closed Verify Plan");
        failClosedPlan.setStartDate(LocalDate.of(2027, 8, 1));
        failClosedPlan.setEndDate(LocalDate.of(2027, 8, 10));
        failClosedPlan.setStatus("PLANNED");
        failClosedPlan.setTherapies(List.of(
                new TherapyPlanItem(1, thAbhyanga.getId(), "Abhyanga", 60, 1),
                new TherapyPlanItem(2, thSwedana.getId(), "Swedana", 35, 1)
        ));
        failClosedPlan = therapyPlanRepository.save(failClosedPlan);

        SchedulingServiceImpl noTxSingle = new SchedulingServiceImpl(
                therapyPlanRepository, therapyRepository, therapistRepository, roomRepository,
                therapyDependencyRepository, therapySessionService,
                userSettingsRepository, userRepository,
                new SchedulingCoordinator(mongoOperations), null, null
        );
        MultiDayScheduleServiceImpl noTxMulti = new MultiDayScheduleServiceImpl(
                therapyPlanRepository, noTxSingle, therapySessionService,
                null, null, new SchedulingCoordinator(mongoOperations)
        );

        MultiDayScheduleRequest multiReq = new MultiDayScheduleRequest(
                failClosedPlan.getId(),
                List.of(
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                thAbhyanga.getId(), LocalDate.of(2027, 8, 1), LocalTime.of(9, 0),
                                synTherapist1.getId(), synTherapyRoom.getId(), null, 1, 1),
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                thSwedana.getId(), LocalDate.of(2027, 8, 2), LocalTime.of(9, 0),
                                synTherapist1.getId(), synSteamRoom.getId(), null, 2, 1)
                )
        );

        SchedulingTransactionException ex = assertThrows(SchedulingTransactionException.class,
                () -> noTxMulti.generateSchedule(multiReq));
        assertEquals(SchedulingErrorCode.TRANSACTIONS_UNAVAILABLE, ex.getErrorCode());
        assertTrue(therapySessionRepository.findByTherapyPlanId(failClosedPlan.getId()).isEmpty(),
                "Fail-closed mode must never persist any partial sessions without transactions");
    }
}
