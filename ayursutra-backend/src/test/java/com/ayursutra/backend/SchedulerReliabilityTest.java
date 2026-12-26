package com.ayursutra.backend;

import com.ayursutra.constant.Role;
import com.ayursutra.constant.RoomType;
import com.ayursutra.constant.TherapySessionStatus;
import com.ayursutra.constant.VerificationStatus;
import com.ayursutra.dto.request.MultiDayScheduleRequest;
import com.ayursutra.dto.request.TherapySessionRequest;
import com.ayursutra.dto.response.MultiDayScheduleResponse;
import com.ayursutra.dto.response.TherapySessionResponse;
import com.ayursutra.entity.Patient;
import com.ayursutra.entity.Room;
import com.ayursutra.entity.Therapist;
import com.ayursutra.entity.Therapy;
import com.ayursutra.entity.TherapyDependency;
import com.ayursutra.entity.TherapyPlan;
import com.ayursutra.entity.TherapyPlanItem;
import com.ayursutra.entity.TherapySession;
import com.ayursutra.entity.User;
import com.ayursutra.entity.UserSettings;
import com.ayursutra.exception.BadRequestException;
import com.ayursutra.exception.SchedulingConflictException;
import com.ayursutra.exception.SchedulingTransactionException;
import com.ayursutra.mapper.TherapyPlanMapper;
import com.ayursutra.mapper.TherapySessionMapper;
import com.ayursutra.repository.DoctorRepository;
import com.ayursutra.repository.PatientRepository;
import com.ayursutra.repository.RoomRepository;
import com.ayursutra.repository.TherapistRepository;
import com.ayursutra.repository.TherapyDependencyRepository;
import com.ayursutra.repository.TherapyPlanRepository;
import com.ayursutra.repository.TherapyRepository;
import com.ayursutra.repository.TherapySessionRepository;
import com.ayursutra.repository.UserRepository;
import com.ayursutra.repository.UserSettingsRepository;
import com.ayursutra.scheduler.MultiDayScheduleServiceImpl;
import com.ayursutra.scheduler.SchedulingCoordinator;
import com.ayursutra.scheduler.SchedulingErrorCode;
import com.ayursutra.scheduler.SchedulingRequest;
import com.ayursutra.scheduler.SchedulingResponse;
import com.ayursutra.scheduler.SchedulingServiceImpl;
import com.ayursutra.security.UserPrincipal;
import com.ayursutra.service.NotificationService;
import com.ayursutra.service.TherapySessionService;
import com.ayursutra.service.impl.TherapyPlanServiceImpl;
import com.ayursutra.service.impl.TherapySessionServiceImpl;
import com.mongodb.client.MongoCollection;
import com.mongodb.client.MongoDatabase;
import com.mongodb.client.model.FindOneAndUpdateOptions;
import org.bson.Document;
import org.bson.conversions.Bson;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.MongoDatabaseFactory;
import org.springframework.data.mongodb.core.MongoOperations;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.TransactionSystemException;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class SchedulerReliabilityTest {

    @Mock
    private TherapyPlanRepository therapyPlanRepository;

    @Mock
    private TherapyRepository therapyRepository;

    @Mock
    private TherapistRepository therapistRepository;

    @Mock
    private RoomRepository roomRepository;

    @Mock
    private TherapyDependencyRepository therapyDependencyRepository;

    @Mock
    private TherapySessionService therapySessionService;

    @Mock
    private TherapySessionRepository therapySessionRepository;

    @Mock
    private TherapySessionMapper therapySessionMapper;

    @Mock
    private NotificationService notificationService;

    @Mock
    private PatientRepository patientRepository;

    @Mock
    private DoctorRepository doctorRepository;

    @Mock
    private TherapyPlanMapper therapyPlanMapper;

    @Mock
    private UserSettingsRepository userSettingsRepository;

    @Mock
    private UserRepository userRepository;

    private RecordingMongoTransactionManager transactionManager;

    @Mock
    private MongoDatabaseFactory mongoDatabaseFactory;

    @Mock
    private MongoDatabase mongoDatabase;

    private SchedulingServiceImpl schedulingService;
    private MultiDayScheduleServiceImpl multiDayScheduleService;

    private Therapy abhyanga;
    private Therapy nasya;
    private Therapy basti;
    private Therapist skilledTherapist;
    private Room therapyRoom;
    private Room panchakarmaRoom;
    private Room recoveryRoom;
    private TherapyPlan basePlan;

    private static class RecordingMongoTransactionManager implements PlatformTransactionManager {
        boolean failOnBegin;
        boolean failOnCommit;
        int commits;
        int rollbacks;

        RecordingMongoTransactionManager(MongoDatabaseFactory ignored) {
        }

        @Override
        public TransactionStatus getTransaction(TransactionDefinition definition) {
            if (failOnBegin) {
                throw new CannotCreateTransactionException("Replica set primary unreachable");
            }
            return new SimpleTransactionStatus();
        }

        @Override
        public void commit(TransactionStatus status) {
            if (failOnCommit) {
                throw new TransactionSystemException("Commit failed due to primary stepdown");
            }
            commits++;
        }

        @Override
        public void rollback(TransactionStatus status) {
            rollbacks++;
        }
    }

    @BeforeEach
    void setUp() {
        lenient().when(mongoDatabaseFactory.getMongoDatabase()).thenReturn(mongoDatabase);
        lenient().when(mongoDatabase.runCommand(any(Document.class))).thenReturn(new Document("setName", "rs-unit"));
        transactionManager = new RecordingMongoTransactionManager(mongoDatabaseFactory);

        schedulingService = new SchedulingServiceImpl(
                therapyPlanRepository,
                therapyRepository,
                therapistRepository,
                roomRepository,
                therapyDependencyRepository,
                therapySessionService,
                userSettingsRepository,
                userRepository,
                new SchedulingCoordinator(),
                transactionManager,
                mongoDatabaseFactory
        );

        multiDayScheduleService = new MultiDayScheduleServiceImpl(
                therapyPlanRepository,
                schedulingService,
                therapySessionService,
                transactionManager,
                mongoDatabaseFactory,
                new SchedulingCoordinator()
        );

        abhyanga = new Therapy();
        abhyanga.setId("th-abhyanga");
        abhyanga.setName("Abhyanga");
        abhyanga.setDurationMinutes(60);
        abhyanga.setActive(true);

        nasya = new Therapy();
        nasya.setId("th-nasya");
        nasya.setName("Nasya");
        nasya.setDurationMinutes(30);
        nasya.setActive(true);

        basti = new Therapy();
        basti.setId("th-basti");
        basti.setName("Basti");
        basti.setDurationMinutes(45);
        basti.setActive(true);

        skilledTherapist = new Therapist();
        skilledTherapist.setId("ther-1");
        skilledTherapist.setFullName("Asha Vaidya");
        skilledTherapist.setSpecialization("Abhyanga");
        skilledTherapist.setTherapySkills(List.of("Abhyanga", "Nasya", "Basti"));
        skilledTherapist.setAvailable(true);

        therapyRoom = new Room();
        therapyRoom.setId("room-therapy");
        therapyRoom.setRoomNumber("TR-101");
        therapyRoom.setType(RoomType.THERAPY_ROOM);
        therapyRoom.setCapacity(1);
        therapyRoom.setActive(true);

        panchakarmaRoom = new Room();
        panchakarmaRoom.setId("room-pk");
        panchakarmaRoom.setRoomNumber("PK-201");
        panchakarmaRoom.setType(RoomType.PANCHAKARMA_ROOM);
        panchakarmaRoom.setCapacity(1);
        panchakarmaRoom.setActive(true);

        recoveryRoom = new Room();
        recoveryRoom.setId("room-rec");
        recoveryRoom.setRoomNumber("RC-1");
        recoveryRoom.setType(RoomType.RECOVERY_ROOM);
        recoveryRoom.setCapacity(2);
        recoveryRoom.setActive(true);

        TherapyPlanItem item1 = new TherapyPlanItem(1, "th-abhyanga", "Abhyanga", 75, 1);
        TherapyPlanItem item2 = new TherapyPlanItem(1, "th-nasya", "Nasya", 30, 2);
        TherapyPlanItem item3 = new TherapyPlanItem(2, "th-basti", "Basti", 50, 1);

        basePlan = new TherapyPlan();
        basePlan.setId("plan-1");
        basePlan.setPatientId("pat-1");
        basePlan.setDoctorId("doc-1");
        basePlan.setStatus("PLANNED");
        basePlan.setStartDate(LocalDate.of(2026, 9, 10));
        basePlan.setEndDate(LocalDate.of(2026, 9, 20));
        basePlan.setTherapies(List.of(item1, item2, item3));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Multi-day batch schedules same-day sequential therapies, routes Nasya to THERAPY_ROOM, preserves duration/day/sequence, and notifies after persistence")
    void multiDaySchedule_Success_PreservesOrderAndNotifiesAfterCommit() {
        when(therapyPlanRepository.findById("plan-1")).thenReturn(Optional.of(basePlan));
        when(therapyRepository.findById("th-abhyanga")).thenReturn(Optional.of(abhyanga));
        when(therapyRepository.findById("th-nasya")).thenReturn(Optional.of(nasya));
        when(therapyRepository.findById("th-basti")).thenReturn(Optional.of(basti));
        when(therapySessionService.getSessionsByTherapyPlan("plan-1")).thenReturn(List.of());
        when(therapySessionService.getSessionsByTherapist("ther-1")).thenReturn(List.of());
        when(therapySessionService.getSessionsByRoom(anyString())).thenReturn(List.of());
        when(therapySessionService.getSessionsByPatient("pat-1")).thenReturn(List.of());
        when(therapistRepository.findAll()).thenReturn(List.of(skilledTherapist));
        when(roomRepository.findByTypeAndActiveTrue(RoomType.THERAPY_ROOM)).thenReturn(List.of(therapyRoom));
        when(roomRepository.findByTypeAndActiveTrue(RoomType.PANCHAKARMA_ROOM)).thenReturn(List.of(panchakarmaRoom));
        when(therapyDependencyRepository.findByTherapyId(anyString())).thenReturn(List.of());
        when(therapyDependencyRepository.findByRelatedTherapyId(anyString())).thenReturn(List.of());

        AtomicInteger counter = new AtomicInteger(1);
        when(therapySessionService.createSession(any(TherapySessionRequest.class), eq(false)))
                .thenAnswer(inv -> {
                    TherapySessionRequest req = inv.getArgument(0);
                    return new TherapySessionResponse(
                            "sess-" + counter.getAndIncrement(),
                            req.getTherapyPlanId(),
                            req.getPatientId(),
                            req.getTherapistId(),
                            req.getRoomId(),
                            req.getTherapyId(),
                            req.getTherapyName(),
                            req.getDayNumber(),
                            req.getSequenceOrder(),
                            req.getSessionDate(),
                            req.getStartTime(),
                            req.getEndTime(),
                            req.getPlannedDurationMinutes(),
                            null,
                            TherapySessionStatus.PLANNED,
                            req.getNotes()
                    );
                });

        MultiDayScheduleRequest request = new MultiDayScheduleRequest(
                "plan-1",
                List.of(
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                "th-abhyanga", LocalDate.of(2026, 9, 10), LocalTime.of(9, 0),
                                null, null, null, 1, 1),
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                "th-nasya", LocalDate.of(2026, 9, 10), LocalTime.of(10, 30),
                                null, null, null, 1, 2),
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                "th-basti", LocalDate.of(2026, 9, 11), LocalTime.of(9, 0),
                                null, null, null, 2, 1)
                )
        );

        MultiDayScheduleResponse response = multiDayScheduleService.generateSchedule(request);

        assertTrue(response.isSuccess());
        assertEquals(3, response.getTotalSessionsCreated());
        assertEquals(75, response.getSessions().get(0).getPlannedDurationMinutes());
        assertEquals(LocalTime.of(10, 15), response.getSessions().get(0).getEndTime());
        assertEquals("room-therapy", response.getSessions().get(1).getRoomId());
        assertEquals("ther-1", response.getSessions().get(1).getTherapistId());
        assertEquals(50, response.getSessions().get(2).getPlannedDurationMinutes());
        verify(therapySessionService, times(3)).createSession(any(), eq(false));
        verify(therapySessionService, times(1)).sendScheduledNotifications(response.getSessions());
    }

    @Test
    @DisplayName("Phase 1 dry-run prevents partial persistence when a later session in the batch fails")
    void multiDaySchedule_DryRunFailure_PersistsZeroSessions() {
        when(therapyPlanRepository.findById("plan-1")).thenReturn(Optional.of(basePlan));
        when(therapyRepository.findById("th-abhyanga")).thenReturn(Optional.of(abhyanga));
        when(therapyRepository.findById("th-basti")).thenReturn(Optional.of(basti));
        when(therapySessionService.getSessionsByTherapyPlan("plan-1")).thenReturn(List.of());
        when(therapySessionService.getSessionsByTherapist("ther-1")).thenReturn(List.of());
        when(therapySessionService.getSessionsByRoom("room-therapy")).thenReturn(List.of());
        when(therapySessionService.getSessionsByPatient("pat-1")).thenReturn(List.of());
        when(therapistRepository.findAll()).thenReturn(List.of(skilledTherapist));
        when(roomRepository.findByTypeAndActiveTrue(RoomType.THERAPY_ROOM)).thenReturn(List.of(therapyRoom));
        when(roomRepository.findByTypeAndActiveTrue(RoomType.PANCHAKARMA_ROOM)).thenReturn(List.of()); // No room for Basti
        when(therapyDependencyRepository.findByTherapyId(anyString())).thenReturn(List.of());
        when(therapyDependencyRepository.findByRelatedTherapyId(anyString())).thenReturn(List.of());

        MultiDayScheduleRequest request = new MultiDayScheduleRequest(
                "plan-1",
                List.of(
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                "th-abhyanga", LocalDate.of(2026, 9, 10), LocalTime.of(9, 0),
                                null, null, null, 1, 1),
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                "th-basti", LocalDate.of(2026, 9, 11), LocalTime.of(9, 0),
                                null, null, null, 2, 1)
                )
        );

        BadRequestException ex = assertThrows(BadRequestException.class,
                () -> multiDayScheduleService.generateSchedule(request));

        assertEquals(SchedulingErrorCode.ROOM_UNAVAILABLE, ex.getErrorCode());
        verify(therapySessionService, never()).createSession(any(), anyBoolean());
        verify(therapySessionService, never()).sendScheduledNotifications(any());
    }

    @Test
    @DisplayName("Phase 2 persistence failure triggers compensating rollback and sends zero notifications")
    void multiDaySchedule_PersistenceFailure_RollsBackEarlierCreatedSessions() {
        when(therapyPlanRepository.findById("plan-1")).thenReturn(Optional.of(basePlan));
        when(therapyRepository.findById("th-abhyanga")).thenReturn(Optional.of(abhyanga));
        when(therapyRepository.findById("th-nasya")).thenReturn(Optional.of(nasya));
        when(therapySessionService.getSessionsByTherapyPlan("plan-1")).thenReturn(List.of());
        when(therapySessionService.getSessionsByTherapist("ther-1")).thenReturn(List.of());
        when(therapySessionService.getSessionsByRoom("room-therapy")).thenReturn(List.of());
        when(therapySessionService.getSessionsByPatient("pat-1")).thenReturn(List.of());
        when(therapistRepository.findAll()).thenReturn(List.of(skilledTherapist));
        when(roomRepository.findByTypeAndActiveTrue(RoomType.THERAPY_ROOM)).thenReturn(List.of(therapyRoom));
        when(therapyDependencyRepository.findByTherapyId(anyString())).thenReturn(List.of());
        when(therapyDependencyRepository.findByRelatedTherapyId(anyString())).thenReturn(List.of());

        TherapySessionResponse firstSaved = new TherapySessionResponse(
                "created-1", "plan-1", "pat-1", "ther-1", "room-therapy",
                "th-abhyanga", "Abhyanga", 1, 1,
                LocalDate.of(2026, 9, 10), LocalTime.of(9, 0), LocalTime.of(10, 15),
                75, null, TherapySessionStatus.PLANNED, "notes");

        when(therapySessionService.createSession(any(TherapySessionRequest.class), eq(false)))
                .thenReturn(firstSaved)
                .thenThrow(new RuntimeException("Simulated DB write failure"));

        MultiDayScheduleRequest request = new MultiDayScheduleRequest(
                "plan-1",
                List.of(
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                "th-abhyanga", LocalDate.of(2026, 9, 10), LocalTime.of(9, 0),
                                null, null, null, 1, 1),
                        new MultiDayScheduleRequest.MultiDaySessionRequest(
                                "th-nasya", LocalDate.of(2026, 9, 10), LocalTime.of(10, 30),
                                null, null, null, 1, 2)
                )
        );

        assertThrows(RuntimeException.class, () -> multiDayScheduleService.generateSchedule(request));
        assertEquals(1, transactionManager.rollbacks);
        assertEquals(0, transactionManager.commits);
        verify(therapySessionService, never()).sendScheduledNotifications(any());
    }

    @Test
    @DisplayName("Retrying an already-scheduled plan item rejects with DUPLICATE_SESSION")
    void scheduleTherapy_DuplicatePlanItem_ThrowsDuplicateSession() {
        TherapySessionResponse existing = new TherapySessionResponse(
                "sess-1", "plan-1", "pat-1", "ther-1", "room-therapy",
                "th-abhyanga", "Abhyanga", 1, 1,
                LocalDate.of(2026, 9, 10), LocalTime.of(9, 0), LocalTime.of(10, 15),
                75, null, TherapySessionStatus.SCHEDULED, null);

        when(therapyPlanRepository.findById("plan-1")).thenReturn(Optional.of(basePlan));
        when(therapyRepository.findById("th-abhyanga")).thenReturn(Optional.of(abhyanga));
        when(therapySessionService.getSessionsByTherapyPlan("plan-1")).thenReturn(List.of(existing));

        SchedulingRequest request = new SchedulingRequest();
        request.setTherapyPlanId("plan-1");
        request.setTherapyId("th-abhyanga");
        request.setSessionDate(LocalDate.of(2026, 9, 11));
        request.setStartTime(LocalTime.of(9, 0));
        request.setDayNumber(1);
        request.setSequenceOrder(1);

        BadRequestException ex = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleTherapy(request));

        assertEquals(SchedulingErrorCode.DUPLICATE_SESSION, ex.getErrorCode());
    }

    @Test
    @DisplayName("Intra-day sequence order rejects when sequence 2 starts before sequence 1 ends")
    void scheduleTherapy_SequenceOrderViolation_ThrowsInvalidSequence() {
        TherapySessionResponse seq1 = new TherapySessionResponse(
                "sess-1", "plan-1", "pat-1", "ther-1", "room-therapy",
                "th-abhyanga", "Abhyanga", 1, 1,
                LocalDate.of(2026, 9, 10), LocalTime.of(10, 0), LocalTime.of(11, 15),
                75, null, TherapySessionStatus.SCHEDULED, null);

        when(therapyPlanRepository.findById("plan-1")).thenReturn(Optional.of(basePlan));
        when(therapyRepository.findById("th-nasya")).thenReturn(Optional.of(nasya));
        when(therapySessionService.getSessionsByTherapyPlan("plan-1")).thenReturn(List.of(seq1));

        SchedulingRequest request = new SchedulingRequest();
        request.setTherapyPlanId("plan-1");
        request.setTherapyId("th-nasya");
        request.setSessionDate(LocalDate.of(2026, 9, 10));
        request.setStartTime(LocalTime.of(9, 0));
        request.setDayNumber(1);
        request.setSequenceOrder(2);

        BadRequestException ex = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleTherapy(request));

        assertEquals(SchedulingErrorCode.INVALID_SEQUENCE, ex.getErrorCode());
    }

    @Test
    @DisplayName("Therapist auto-assignment matches therapySkills and distinguishes MISSING_THERAPIST_SPECIALIZATION vs THERAPIST_UNAVAILABLE")
    void therapistValidation_DistinguishesSkillsAndAvailability() {
        TherapyPlan simplePlan = new TherapyPlan();
        simplePlan.setId("plan-2");
        simplePlan.setPatientId("pat-1");
        simplePlan.setStartDate(LocalDate.of(2026, 9, 10));
        simplePlan.setEndDate(LocalDate.of(2026, 9, 20));
        simplePlan.setTherapies(List.of(new TherapyPlanItem(1, "th-nasya", "Nasya", 30, 1)));

        Therapist unavailableTherapist = new Therapist();
        unavailableTherapist.setId("ther-off");
        unavailableTherapist.setFullName("Off Therapist");
        unavailableTherapist.setSpecialization("Abhyanga");
        unavailableTherapist.setTherapySkills(List.of("Nasya"));
        unavailableTherapist.setAvailable(false);

        when(therapyPlanRepository.findById("plan-2")).thenReturn(Optional.of(simplePlan));
        when(therapyRepository.findById("th-nasya")).thenReturn(Optional.of(nasya));
        when(therapySessionService.getSessionsByTherapyPlan("plan-2")).thenReturn(List.of());
        when(therapyDependencyRepository.findByTherapyId("th-nasya")).thenReturn(List.of());
        when(therapyDependencyRepository.findByRelatedTherapyId("th-nasya")).thenReturn(List.of());

        // Case 1: Manual unqualified therapist -> MISSING_THERAPIST_SPECIALIZATION
        Therapist unqualified = new Therapist();
        unqualified.setId("ther-unq");
        unqualified.setFullName("Wrong Skill");
        unqualified.setSpecialization("Swedana");
        unqualified.setTherapySkills(List.of("Swedana"));
        unqualified.setAvailable(true);
        when(therapistRepository.findById("ther-unq")).thenReturn(Optional.of(unqualified));

        SchedulingRequest unqReq = new SchedulingRequest();
        unqReq.setTherapyPlanId("plan-2");
        unqReq.setTherapyId("th-nasya");
        unqReq.setSessionDate(LocalDate.of(2026, 9, 10));
        unqReq.setStartTime(LocalTime.of(9, 0));
        unqReq.setTherapistId("ther-unq");

        BadRequestException unqEx = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleTherapy(unqReq));
        assertEquals(SchedulingErrorCode.MISSING_THERAPIST_SPECIALIZATION, unqEx.getErrorCode());

        // Case 2: Qualified therapist unavailable -> THERAPIST_UNAVAILABLE
        when(therapistRepository.findAll()).thenReturn(List.of(unavailableTherapist));
        SchedulingRequest autoReq = new SchedulingRequest();
        autoReq.setTherapyPlanId("plan-2");
        autoReq.setTherapyId("th-nasya");
        autoReq.setSessionDate(LocalDate.of(2026, 9, 10));
        autoReq.setStartTime(LocalTime.of(9, 0));

        BadRequestException unavailEx = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleTherapy(autoReq));
        assertEquals(SchedulingErrorCode.THERAPIST_UNAVAILABLE, unavailEx.getErrorCode());

        // Case 3: Auto-assignment succeeds via therapySkills even when primary specialization differs
        when(therapistRepository.findAll()).thenReturn(List.of(skilledTherapist));
        when(therapySessionService.getSessionsByTherapist("ther-1")).thenReturn(List.of());
        when(roomRepository.findByTypeAndActiveTrue(RoomType.THERAPY_ROOM)).thenReturn(List.of(therapyRoom));
        when(therapySessionService.getSessionsByRoom("room-therapy")).thenReturn(List.of());
        when(therapySessionService.getSessionsByPatient("pat-1")).thenReturn(List.of());
        when(therapySessionService.createSession(any(TherapySessionRequest.class), eq(false)))
                .thenAnswer(inv -> {
                    TherapySessionRequest req = inv.getArgument(0);
                    return new TherapySessionResponse("s-1", req.getTherapyPlanId(), req.getPatientId(),
                            req.getTherapistId(), req.getRoomId(), req.getTherapyId(), req.getTherapyName(),
                            req.getDayNumber(), req.getSequenceOrder(), req.getSessionDate(),
                            req.getStartTime(), req.getEndTime(), req.getPlannedDurationMinutes(),
                            null, TherapySessionStatus.PLANNED, null);
                });

        SchedulingResponse ok = schedulingService.scheduleTherapy(autoReq);
        assertEquals("ther-1", ok.getSession().getTherapistId());
    }

    @Test
    @DisplayName("Room validation rejects unsuitable rooms such as RECOVERY_ROOM or STEAM_ROOM for Basti")
    void roomValidation_RejectsUnsuitableRoomTypes() {
        TherapyPlan bastiPlan = new TherapyPlan();
        bastiPlan.setId("plan-basti");
        bastiPlan.setPatientId("pat-1");
        bastiPlan.setStartDate(LocalDate.of(2026, 9, 10));
        bastiPlan.setEndDate(LocalDate.of(2026, 9, 20));
        bastiPlan.setTherapies(List.of(new TherapyPlanItem(1, "th-basti", "Basti", 45, 1)));

        when(therapyPlanRepository.findById("plan-basti")).thenReturn(Optional.of(bastiPlan));
        when(therapyRepository.findById("th-basti")).thenReturn(Optional.of(basti));
        when(therapySessionService.getSessionsByTherapyPlan("plan-basti")).thenReturn(List.of());
        when(therapyDependencyRepository.findByTherapyId("th-basti")).thenReturn(List.of());
        when(therapyDependencyRepository.findByRelatedTherapyId("th-basti")).thenReturn(List.of());
        when(therapistRepository.findAll()).thenReturn(List.of(skilledTherapist));
        when(therapySessionService.getSessionsByTherapist("ther-1")).thenReturn(List.of());
        when(roomRepository.findById("room-rec")).thenReturn(Optional.of(recoveryRoom));

        SchedulingRequest request = new SchedulingRequest();
        request.setTherapyPlanId("plan-basti");
        request.setTherapyId("th-basti");
        request.setSessionDate(LocalDate.of(2026, 9, 10));
        request.setStartTime(LocalTime.of(9, 0));
        request.setRoomId("room-rec");

        BadRequestException ex = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleTherapy(request));

        assertEquals(SchedulingErrorCode.ROOM_UNAVAILABLE, ex.getErrorCode());
    }

    @Test
    @DisplayName("CANCELLED and SKIPPED sessions do not block resources and do not satisfy REQUIRES rules")
    void cancelledAndSkippedSessions_ExcludedFromAvailabilityAndDependencies() {
        TherapySessionResponse cancelledSession = new TherapySessionResponse(
                "sess-cancel", "plan-1", "pat-other", "ther-1", "room-therapy",
                "th-abhyanga", "Abhyanga", 1, 1,
                LocalDate.of(2026, 9, 10), LocalTime.of(9, 0), LocalTime.of(10, 0),
                60, null, TherapySessionStatus.CANCELLED, null);

        TherapySessionResponse skippedInPlan = new TherapySessionResponse(
                "sess-skip", "plan-1", "pat-1", "ther-1", "room-therapy",
                "th-abhyanga", "Abhyanga", 1, 1,
                LocalDate.of(2026, 9, 10), LocalTime.of(9, 0), LocalTime.of(10, 0),
                60, null, TherapySessionStatus.SKIPPED, null);

        TherapyDependency requiresAbhyanga = TherapyDependency.builder()
                .id("dep-req")
                .therapyId("th-basti")
                .relatedTherapyId("th-abhyanga")
                .dependencyType(TherapyDependency.DependencyType.REQUIRES)
                .approvalStatus(TherapyDependency.ApprovalStatus.APPROVED)
                .active(true)
                .build();

        TherapyPlan testPlan = new TherapyPlan();
        testPlan.setId("plan-1");
        testPlan.setPatientId("pat-1");
        testPlan.setStartDate(LocalDate.of(2026, 9, 10));
        testPlan.setEndDate(LocalDate.of(2026, 9, 20));
        testPlan.setTherapies(List.of(
                new TherapyPlanItem(1, "th-abhyanga", "Abhyanga", 60, 1),
                new TherapyPlanItem(2, "th-basti", "Basti", 45, 1)
        ));

        // 1. SKIPPED Abhyanga in plan must NOT satisfy APPROVED REQUIRES dependency for Basti
        when(therapyPlanRepository.findById("plan-1")).thenReturn(Optional.of(testPlan));
        when(therapyRepository.findById("th-basti")).thenReturn(Optional.of(basti));
        when(therapyRepository.findById("th-abhyanga")).thenReturn(Optional.of(abhyanga));
        when(therapySessionService.getSessionsByTherapyPlan("plan-1")).thenReturn(List.of(skippedInPlan));
        when(therapyDependencyRepository.findByTherapyId("th-basti")).thenReturn(List.of(requiresAbhyanga));
        when(therapyDependencyRepository.findByRelatedTherapyId("th-basti")).thenReturn(List.of());

        SchedulingRequest bastiReq = new SchedulingRequest();
        bastiReq.setTherapyPlanId("plan-1");
        bastiReq.setTherapyId("th-basti");
        bastiReq.setSessionDate(LocalDate.of(2026, 9, 11));
        bastiReq.setStartTime(LocalTime.of(9, 0));
        bastiReq.setDayNumber(2);
        bastiReq.setSequenceOrder(1);

        BadRequestException depEx = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleTherapy(bastiReq));
        assertEquals(SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION, depEx.getErrorCode());

        // 2. CANCELLED session on therapist/room/patient slot must NOT block rescheduling Abhyanga
        when(therapyRepository.findById("th-abhyanga")).thenReturn(Optional.of(abhyanga));
        when(therapyDependencyRepository.findByTherapyId("th-abhyanga")).thenReturn(List.of());
        when(therapyDependencyRepository.findByRelatedTherapyId("th-abhyanga")).thenReturn(List.of());
        when(therapistRepository.findAll()).thenReturn(List.of(skilledTherapist));
        when(therapySessionService.getSessionsByTherapist("ther-1")).thenReturn(List.of(cancelledSession));
        when(roomRepository.findByTypeAndActiveTrue(RoomType.THERAPY_ROOM)).thenReturn(List.of(therapyRoom));
        when(therapySessionService.getSessionsByRoom("room-therapy")).thenReturn(List.of(cancelledSession));
        when(therapySessionService.getSessionsByPatient("pat-1")).thenReturn(List.of(skippedInPlan));
        when(therapySessionService.createSession(any(TherapySessionRequest.class), eq(false)))
                .thenAnswer(inv -> {
                    TherapySessionRequest req = inv.getArgument(0);
                    return new TherapySessionResponse("new-1", req.getTherapyPlanId(), req.getPatientId(),
                            req.getTherapistId(), req.getRoomId(), req.getTherapyId(), req.getTherapyName(),
                            req.getDayNumber(), req.getSequenceOrder(), req.getSessionDate(),
                            req.getStartTime(), req.getEndTime(), req.getPlannedDurationMinutes(),
                            null, TherapySessionStatus.PLANNED, null);
                });

        SchedulingRequest abhyangaRetry = new SchedulingRequest();
        abhyangaRetry.setTherapyPlanId("plan-1");
        abhyangaRetry.setTherapyId("th-abhyanga");
        abhyangaRetry.setSessionDate(LocalDate.of(2026, 9, 10));
        abhyangaRetry.setStartTime(LocalTime.of(9, 0));
        abhyangaRetry.setDayNumber(1);
        abhyangaRetry.setSequenceOrder(1);

        SchedulingResponse ok = schedulingService.scheduleTherapy(abhyangaRetry);
        assertTrue(ok.isSuccess());
        assertEquals("new-1", ok.getSession().getId());
    }

    @Test
    @DisplayName("Dependency validation enforces APPROVED CONFLICTS and MIN_GAP days, while PENDING/REJECTED/legacy CONFLICTS do not block")
    void dependencyEngine_EnforcesApprovedRulesAndIgnoresUnapprovedOrLegacyConflicts() {
        TherapyPlan plan = new TherapyPlan();
        plan.setId("plan-dep");
        plan.setPatientId("pat-1");
        plan.setStartDate(LocalDate.of(2026, 9, 10));
        plan.setEndDate(LocalDate.of(2026, 9, 25));
        plan.setTherapies(List.of(
                new TherapyPlanItem(1, "th-abhyanga", "Abhyanga", 60, 1),
                new TherapyPlanItem(2, "th-basti", "Basti", 45, 1)
        ));

        TherapySessionResponse abhyangaDay1 = new TherapySessionResponse(
                "s-abh", "plan-dep", "pat-1", "ther-1", "room-therapy",
                "th-abhyanga", "Abhyanga", 1, 1,
                LocalDate.of(2026, 9, 10), LocalTime.of(9, 0), LocalTime.of(10, 0),
                60, null, TherapySessionStatus.SCHEDULED, null);

        when(therapyPlanRepository.findById("plan-dep")).thenReturn(Optional.of(plan));
        when(therapyRepository.findById("th-basti")).thenReturn(Optional.of(basti));
        when(therapyRepository.findById("th-abhyanga")).thenReturn(Optional.of(abhyanga));
        when(therapySessionService.getSessionsByTherapyPlan("plan-dep")).thenReturn(List.of(abhyangaDay1));

        // Unapproved (PENDING_APPROVAL), REJECTED, and legacy CONFLICTS (approvalStatus == null) must NOT block
        TherapyDependency pendingRule = TherapyDependency.builder()
                .id("d-pend").therapyId("th-basti").relatedTherapyId("th-abhyanga")
                .dependencyType(TherapyDependency.DependencyType.CONFLICTS)
                .approvalStatus(TherapyDependency.ApprovalStatus.PENDING_APPROVAL).active(true).build();
        TherapyDependency legacyConflict = TherapyDependency.builder()
                .id("d-leg").therapyId("th-basti").relatedTherapyId("th-abhyanga")
                .dependencyType(TherapyDependency.DependencyType.CONFLICTS)
                .approvalStatus(null).active(true).build();

        when(therapyDependencyRepository.findByTherapyId("th-basti")).thenReturn(List.of(pendingRule, legacyConflict));
        when(therapyDependencyRepository.findByRelatedTherapyId("th-basti")).thenReturn(List.of());
        when(therapistRepository.findAll()).thenReturn(List.of(skilledTherapist));
        when(therapySessionService.getSessionsByTherapist("ther-1")).thenReturn(List.of());
        when(roomRepository.findByTypeAndActiveTrue(RoomType.PANCHAKARMA_ROOM)).thenReturn(List.of(panchakarmaRoom));
        when(therapySessionService.getSessionsByRoom("room-pk")).thenReturn(List.of());
        when(therapySessionService.getSessionsByPatient("pat-1")).thenReturn(List.of(abhyangaDay1));
        when(therapySessionService.createSession(any(TherapySessionRequest.class), eq(false)))
                .thenAnswer(inv -> {
                    TherapySessionRequest req = inv.getArgument(0);
                    return new TherapySessionResponse("s-basti", req.getTherapyPlanId(), req.getPatientId(),
                            req.getTherapistId(), req.getRoomId(), req.getTherapyId(), req.getTherapyName(),
                            req.getDayNumber(), req.getSequenceOrder(), req.getSessionDate(),
                            req.getStartTime(), req.getEndTime(), req.getPlannedDurationMinutes(),
                            null, TherapySessionStatus.PLANNED, null);
                });

        SchedulingRequest bastiSameDay = new SchedulingRequest();
        bastiSameDay.setTherapyPlanId("plan-dep");
        bastiSameDay.setTherapyId("th-basti");
        bastiSameDay.setSessionDate(LocalDate.of(2026, 9, 10));
        bastiSameDay.setStartTime(LocalTime.of(11, 0));
        bastiSameDay.setDayNumber(2);
        bastiSameDay.setSequenceOrder(1);

        SchedulingResponse allowed = schedulingService.scheduleTherapy(bastiSameDay);
        assertTrue(allowed.isSuccess());

        // Now add an APPROVED CONFLICTS rule (sameDayOnly=true) -> same day MUST be blocked
        TherapyDependency approvedConflict = TherapyDependency.builder()
                .id("d-app").therapyId("th-basti").relatedTherapyId("th-abhyanga")
                .dependencyType(TherapyDependency.DependencyType.CONFLICTS)
                .sameDayOnly(true)
                .approvalStatus(TherapyDependency.ApprovalStatus.APPROVED).active(true).build();
        when(therapyDependencyRepository.findByTherapyId("th-basti")).thenReturn(List.of(approvedConflict));

        BadRequestException conflictEx = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleTherapy(bastiSameDay));
        assertEquals(SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION, conflictEx.getErrorCode());

        // Now test APPROVED MIN_GAP with minimumGapDays = 3 -> Day+1 blocked, Day+3 allowed
        TherapyDependency approvedMinGapDays = TherapyDependency.builder()
                .id("d-gap").therapyId("th-basti").relatedTherapyId("th-abhyanga")
                .dependencyType(TherapyDependency.DependencyType.MIN_GAP)
                .minimumGapDays(3)
                .approvalStatus(TherapyDependency.ApprovalStatus.APPROVED).active(true).build();
        when(therapyDependencyRepository.findByTherapyId("th-basti")).thenReturn(List.of(approvedMinGapDays));

        SchedulingRequest tooSoon = new SchedulingRequest();
        tooSoon.setTherapyPlanId("plan-dep");
        tooSoon.setTherapyId("th-basti");
        tooSoon.setSessionDate(LocalDate.of(2026, 9, 11));
        tooSoon.setStartTime(LocalTime.of(9, 0));
        tooSoon.setDayNumber(2);
        tooSoon.setSequenceOrder(1);

        BadRequestException gapEx = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleTherapy(tooSoon));
        assertEquals(SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION, gapEx.getErrorCode());

        SchedulingRequest afterGap = new SchedulingRequest();
        afterGap.setTherapyPlanId("plan-dep");
        afterGap.setTherapyId("th-basti");
        afterGap.setSessionDate(LocalDate.of(2026, 9, 13));
        afterGap.setStartTime(LocalTime.of(9, 0));
        afterGap.setDayNumber(2);
        afterGap.setSequenceOrder(1);

        SchedulingResponse gapOk = schedulingService.scheduleTherapy(afterGap);
        assertTrue(gapOk.isSuccess());
    }

    @Test
    @DisplayName("Patient authorization restricts plan and session reads to the logged-in patient and supports getMySessions")
    void patientAuthorization_BlocksCrossPatientAccessAndAllowsGetMySessions() {
        User patientUser = new User();
        patientUser.setId("user-pat-1");
        patientUser.setEmail("sarika@gmail.com");
        patientUser.setRole(Role.PATIENT);
        patientUser.setEnabled(true);

        UserPrincipal principal = new UserPrincipal(patientUser);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities())
        );

        Patient ownPatient = new Patient();
        ownPatient.setId("pat-own");
        ownPatient.setUserId("user-pat-1");

        TherapyPlan otherPlan = new TherapyPlan();
        otherPlan.setId("plan-other");
        otherPlan.setPatientId("pat-other");

        TherapySession otherSession = new TherapySession();
        otherSession.setId("sess-other");
        otherSession.setPatientId("pat-other");

        TherapySession ownSession = new TherapySession();
        ownSession.setId("sess-own");
        ownSession.setPatientId("pat-own");

        TherapySessionResponse ownSessionResponse = new TherapySessionResponse(
                "sess-own", "plan-own", "pat-own", "ther-1", "room-therapy",
                "th-abhyanga", "Abhyanga", 1, 1,
                LocalDate.of(2026, 9, 10), LocalTime.of(9, 0), LocalTime.of(10, 0),
                60, null, TherapySessionStatus.PLANNED, null);

        TherapyPlanServiceImpl planService = new TherapyPlanServiceImpl(
                therapyPlanRepository, therapyPlanMapper, patientRepository, doctorRepository, therapySessionRepository);
        TherapySessionServiceImpl sessionService = new TherapySessionServiceImpl(
                therapySessionRepository, therapySessionMapper, therapyPlanRepository, notificationService, patientRepository);

        when(patientRepository.findByUserId("user-pat-1")).thenReturn(Optional.of(ownPatient));
        when(therapyPlanRepository.findById("plan-other")).thenReturn(Optional.of(otherPlan));
        when(therapySessionRepository.findById("sess-other")).thenReturn(Optional.of(otherSession));

        assertThrows(AccessDeniedException.class, () -> planService.getPlanById("plan-other"));
        assertThrows(AccessDeniedException.class, () -> sessionService.getSessionsByPatient("pat-other"));
        assertThrows(AccessDeniedException.class, () -> sessionService.getSessionById("sess-other"));
        assertThrows(AccessDeniedException.class, () -> sessionService.getSessionsByTherapyPlan("plan-other"));

        when(therapySessionRepository.findByPatientId("pat-own")).thenReturn(List.of(ownSession));
        when(therapySessionMapper.toResponse(ownSession)).thenReturn(ownSessionResponse);

        List<TherapySessionResponse> mySessions = sessionService.getMySessions();
        assertEquals(1, mySessions.size());
        assertEquals("sess-own", mySessions.get(0).getId());
    }

    @Test
    @DisplayName("Generic THERAPY_ROOM cannot bypass specialized PANCHAKARMA_ROOM or STEAM_ROOM requirements")
    void roomValidation_BlocksGenericTherapyRoomForSpecialtyTherapies() {
        TherapyPlan bastiPlan = new TherapyPlan();
        bastiPlan.setId("plan-basti-strict");
        bastiPlan.setPatientId("pat-1");
        bastiPlan.setStartDate(LocalDate.of(2026, 9, 10));
        bastiPlan.setEndDate(LocalDate.of(2026, 9, 20));
        bastiPlan.setTherapies(List.of(new TherapyPlanItem(1, "th-basti", "Basti", 45, 1)));

        when(therapyPlanRepository.findById("plan-basti-strict")).thenReturn(Optional.of(bastiPlan));
        when(therapyRepository.findById("th-basti")).thenReturn(Optional.of(basti));
        when(therapySessionService.getSessionsByTherapyPlan("plan-basti-strict")).thenReturn(List.of());
        when(therapyDependencyRepository.findByTherapyId("th-basti")).thenReturn(List.of());
        when(therapyDependencyRepository.findByRelatedTherapyId("th-basti")).thenReturn(List.of());
        when(therapistRepository.findAll()).thenReturn(List.of(skilledTherapist));
        when(therapySessionService.getSessionsByTherapist("ther-1")).thenReturn(List.of());
        when(roomRepository.findById("room-therapy")).thenReturn(Optional.of(therapyRoom));

        SchedulingRequest request = new SchedulingRequest();
        request.setTherapyPlanId("plan-basti-strict");
        request.setTherapyId("th-basti");
        request.setSessionDate(LocalDate.of(2026, 9, 10));
        request.setStartTime(LocalTime.of(9, 0));
        request.setRoomId("room-therapy");

        BadRequestException ex = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleTherapy(request));
        assertEquals(SchedulingErrorCode.ROOM_UNAVAILABLE, ex.getErrorCode());
    }

    @Test
    @DisplayName("Configured UserSettings working hours/days are enforced, while missing UserSettings imposes no invented restrictions")
    void therapistWorkingHours_RespectedOnlyWhenUserSettingsExists() {
        SchedulingServiceImpl schedulerWithSettings = new SchedulingServiceImpl(
                therapyPlanRepository, therapyRepository, therapistRepository, roomRepository,
                therapyDependencyRepository, therapySessionService,
                userSettingsRepository, userRepository, new SchedulingCoordinator(), transactionManager, mongoDatabaseFactory
        );

        Therapist therWithUser = new Therapist();
        therWithUser.setId("ther-ws");
        therWithUser.setUserId("user-ther-ws");
        therWithUser.setFullName("Vaidya Meera");
        therWithUser.setSpecialization("Abhyanga");
        therWithUser.setAvailable(true);

        User therUser = new User();
        therUser.setId("user-ther-ws");
        therUser.setRole(Role.THERAPIST);
        therUser.setEnabled(true);
        therUser.setVerificationStatus(VerificationStatus.APPROVED);

        UserSettings settings = UserSettings.builder()
                .userId("user-ther-ws")
                .workingHoursStart("09:00")
                .workingHoursEnd("17:00")
                .workingDays(List.of("MONDAY", "TUESDAY"))
                .build();

        TherapyPlan plan = new TherapyPlan();
        plan.setId("plan-ws");
        plan.setPatientId("pat-1");
        plan.setStartDate(LocalDate.of(2026, 9, 10)); // Thursday
        plan.setEndDate(LocalDate.of(2026, 9, 20));
        plan.setTherapies(List.of(new TherapyPlanItem(1, "th-abhyanga", "Abhyanga", 60, 1)));

        when(therapyPlanRepository.findById("plan-ws")).thenReturn(Optional.of(plan));
        when(therapyRepository.findById("th-abhyanga")).thenReturn(Optional.of(abhyanga));
        when(therapySessionService.getSessionsByTherapyPlan("plan-ws")).thenReturn(List.of());
        when(therapyDependencyRepository.findByTherapyId("th-abhyanga")).thenReturn(List.of());
        when(therapyDependencyRepository.findByRelatedTherapyId("th-abhyanga")).thenReturn(List.of());
        when(therapistRepository.findById("ther-ws")).thenReturn(Optional.of(therWithUser));
        when(userRepository.findById("user-ther-ws")).thenReturn(Optional.of(therUser));
        when(userSettingsRepository.findByUserId("user-ther-ws")).thenReturn(Optional.of(settings));

        // 1. Thursday not in MONDAY/TUESDAY -> THERAPIST_UNAVAILABLE
        SchedulingRequest thursdayReq = new SchedulingRequest();
        thursdayReq.setTherapyPlanId("plan-ws");
        thursdayReq.setTherapyId("th-abhyanga");
        thursdayReq.setSessionDate(LocalDate.of(2026, 9, 10));
        thursdayReq.setStartTime(LocalTime.of(10, 0));
        thursdayReq.setTherapistId("ther-ws");

        BadRequestException dayEx = assertThrows(BadRequestException.class,
                () -> schedulerWithSettings.scheduleTherapy(thursdayReq));
        assertEquals(SchedulingErrorCode.THERAPIST_UNAVAILABLE, dayEx.getErrorCode());

        // 2. Monday after 17:00 -> THERAPIST_UNAVAILABLE
        SchedulingRequest lateMondayReq = new SchedulingRequest();
        lateMondayReq.setTherapyPlanId("plan-ws");
        lateMondayReq.setTherapyId("th-abhyanga");
        lateMondayReq.setSessionDate(LocalDate.of(2026, 9, 14)); // Monday
        lateMondayReq.setStartTime(LocalTime.of(16, 30)); // ends 17:30 > 17:00
        lateMondayReq.setTherapistId("ther-ws");

        BadRequestException hourEx = assertThrows(BadRequestException.class,
                () -> schedulerWithSettings.scheduleTherapy(lateMondayReq));
        assertEquals(SchedulingErrorCode.THERAPIST_UNAVAILABLE, hourEx.getErrorCode());

        // 3. Missing UserSettings on Sunday evening (19:00) -> NOT restricted artificially
        when(userSettingsRepository.findByUserId("user-ther-ws")).thenReturn(Optional.empty());
        when(therapySessionService.getSessionsByTherapist("ther-ws")).thenReturn(List.of());
        when(roomRepository.findByTypeAndActiveTrue(RoomType.THERAPY_ROOM)).thenReturn(List.of(therapyRoom));
        when(therapySessionService.getSessionsByRoom("room-therapy")).thenReturn(List.of());
        when(therapySessionService.getSessionsByPatient("pat-1")).thenReturn(List.of());
        when(therapySessionService.createSession(any(TherapySessionRequest.class), eq(false)))
                .thenAnswer(inv -> {
                    TherapySessionRequest req = inv.getArgument(0);
                    return new TherapySessionResponse("ws-ok", req.getTherapyPlanId(), req.getPatientId(),
                            req.getTherapistId(), req.getRoomId(), req.getTherapyId(), req.getTherapyName(),
                            req.getDayNumber(), req.getSequenceOrder(), req.getSessionDate(),
                            req.getStartTime(), req.getEndTime(), req.getPlannedDurationMinutes(),
                            null, TherapySessionStatus.PLANNED, null);
                });

        SchedulingRequest sundayEveningReq = new SchedulingRequest();
        sundayEveningReq.setTherapyPlanId("plan-ws");
        sundayEveningReq.setTherapyId("th-abhyanga");
        sundayEveningReq.setSessionDate(LocalDate.of(2026, 9, 13)); // Sunday
        sundayEveningReq.setStartTime(LocalTime.of(19, 0));
        sundayEveningReq.setTherapistId("ther-ws");

        SchedulingResponse ok = schedulerWithSettings.scheduleTherapy(sundayEveningReq);
        assertEquals("ws-ok", ok.getSession().getId());
    }

    @Test
    @DisplayName("Cross-midnight session passes both SchedulingServiceImpl dry-run and TherapySessionServiceImpl persistence, while bogus end<start still fails")
    void crossMidnightValidationConsistentAcrossDryRunAndPersistence() {
        TherapyPlan nightPlan = new TherapyPlan();
        nightPlan.setId("plan-night");
        nightPlan.setPatientId("pat-1");
        nightPlan.setStatus("PLANNED");
        nightPlan.setStartDate(LocalDate.of(2026, 9, 10));
        nightPlan.setEndDate(LocalDate.of(2026, 9, 20));
        nightPlan.setTherapies(List.of(new TherapyPlanItem(1, "th-abhyanga", "Abhyanga", 60, 1)));

        TherapySessionServiceImpl realSessionService = new TherapySessionServiceImpl(
                therapySessionRepository, new TherapySessionMapper(), therapyPlanRepository,
                notificationService, patientRepository, therapistRepository
        );
        SchedulingServiceImpl realScheduler = new SchedulingServiceImpl(
                therapyPlanRepository, therapyRepository, therapistRepository, roomRepository,
                therapyDependencyRepository, realSessionService,
                userSettingsRepository, userRepository, new SchedulingCoordinator(), transactionManager, mongoDatabaseFactory
        );

        when(therapyPlanRepository.findById("plan-night")).thenReturn(Optional.of(nightPlan));
        when(therapyRepository.findById("th-abhyanga")).thenReturn(Optional.of(abhyanga));
        when(therapySessionRepository.findByTherapyPlanId("plan-night")).thenReturn(List.of());
        when(therapyDependencyRepository.findByTherapyId("th-abhyanga")).thenReturn(List.of());
        when(therapyDependencyRepository.findByRelatedTherapyId("th-abhyanga")).thenReturn(List.of());
        when(therapistRepository.findAll()).thenReturn(List.of(skilledTherapist));
        when(therapySessionRepository.findByTherapistId("ther-1")).thenReturn(List.of());
        when(roomRepository.findByTypeAndActiveTrue(RoomType.THERAPY_ROOM)).thenReturn(List.of(therapyRoom));
        when(therapySessionRepository.findByRoomId("room-therapy")).thenReturn(List.of());
        when(therapySessionRepository.findByPatientId("pat-1")).thenReturn(List.of());
        when(therapySessionRepository.save(any(TherapySession.class))).thenAnswer(inv -> {
            TherapySession s = inv.getArgument(0);
            s.setId("sess-midnight");
            return s;
        });

        SchedulingRequest midnightReq = new SchedulingRequest();
        midnightReq.setTherapyPlanId("plan-night");
        midnightReq.setTherapyId("th-abhyanga");
        midnightReq.setSessionDate(LocalDate.of(2026, 9, 10));
        midnightReq.setStartTime(LocalTime.of(23, 30));

        SchedulingResponse response = realScheduler.scheduleTherapy(midnightReq);
        assertTrue(response.isSuccess());
        assertEquals(LocalTime.of(0, 30), response.getSession().getEndTime());

        // Bogus non-matching endTime (10:00 -> 09:00 for 60m duration) still fails
        TherapySessionRequest bogusReq = new TherapySessionRequest();
        bogusReq.setDayNumber(1);
        bogusReq.setSequenceOrder(1);
        bogusReq.setPlannedDurationMinutes(60);
        bogusReq.setStartTime(LocalTime.of(10, 0));
        bogusReq.setEndTime(LocalTime.of(9, 0));
        assertThrows(RuntimeException.class, () -> realSessionService.createSession(bogusReq, false));
    }

    @Test
    @DisplayName("updateSession persists roomId, updateSessionStatus syncs plan status, and notifications resolve User IDs and isolate failures")
    void sessionUpdateRoomSyncAndSafeNotifications() {
        TherapySessionServiceImpl realSessionService = new TherapySessionServiceImpl(
                therapySessionRepository, new TherapySessionMapper(), therapyPlanRepository,
                notificationService, patientRepository, therapistRepository
        );

        TherapyPlan plan = new TherapyPlan();
        plan.setId("plan-sync");
        plan.setStatus("PLANNED");

        TherapySession existing = new TherapySession();
        existing.setId("sess-1");
        existing.setTherapyPlanId("plan-sync");
        existing.setPatientId("pat-entity-1");
        existing.setTherapistId("ther-entity-1");
        existing.setRoomId("room-old");
        existing.setTherapyName("Abhyanga");
        existing.setDayNumber(1);
        existing.setSequenceOrder(1);
        existing.setPlannedDurationMinutes(60);
        existing.setStartTime(LocalTime.of(9, 0));
        existing.setEndTime(LocalTime.of(10, 0));
        existing.setStatus(TherapySessionStatus.PLANNED);

        TherapySessionRequest updateReq = new TherapySessionRequest();
        updateReq.setTherapyPlanId("plan-sync");
        updateReq.setPatientId("pat-entity-1");
        updateReq.setTherapistId("ther-entity-1");
        updateReq.setRoomId("room-new");
        updateReq.setTherapyId("th-abhyanga");
        updateReq.setTherapyName("Abhyanga");
        updateReq.setDayNumber(1);
        updateReq.setSequenceOrder(1);
        updateReq.setSessionDate(LocalDate.of(2026, 9, 10));
        updateReq.setStartTime(LocalTime.of(9, 0));
        updateReq.setEndTime(LocalTime.of(10, 0));
        updateReq.setPlannedDurationMinutes(60);
        updateReq.setStatus(TherapySessionStatus.SCHEDULED);

        when(therapySessionRepository.findById("sess-1")).thenReturn(Optional.of(existing));
        when(therapySessionRepository.save(any(TherapySession.class))).thenAnswer(inv -> inv.getArgument(0));
        when(therapyPlanRepository.findById("plan-sync")).thenReturn(Optional.of(plan));
        when(therapySessionRepository.findByTherapyPlanId("plan-sync")).thenReturn(List.of(existing));

        TherapySessionResponse updated = realSessionService.updateSession("sess-1", updateReq);
        assertEquals("room-new", updated.getRoomId());

        // Complete the session -> plan status must refresh to COMPLETED
        Patient pat = new Patient();
        pat.setId("pat-entity-1");
        pat.setUserId("user-pat-99");
        Therapist ther = new Therapist();
        ther.setId("ther-entity-1");
        ther.setUserId("user-ther-88");

        when(patientRepository.findById("pat-entity-1")).thenReturn(Optional.of(pat));
        when(therapistRepository.findById("ther-entity-1")).thenReturn(Optional.of(ther));

        realSessionService.updateSessionStatus("sess-1", "COMPLETED", "Done");
        assertEquals("COMPLETED", plan.getStatus());

        // Notifications resolve User.id and never propagate notification failures
        doThrow(new RuntimeException("Notification transport error"))
                .when(notificationService)
                .sendNotificationToUser(eq("user-pat-99"), anyString(), anyString(), any(), anyString());

        assertDoesNotThrow(() -> realSessionService.sendScheduledNotifications(List.of(updated)));
        verify(notificationService, times(1)).sendNotificationToUser(
                eq("user-pat-99"), anyString(), anyString(), eq(com.ayursutra.constant.NotificationType.THERAPY_COMPLETED), eq("/patient/sessions"));
        verify(notificationService, times(1)).sendNotificationToUser(
                eq("user-pat-99"), anyString(), anyString(), eq(com.ayursutra.constant.NotificationType.THERAPY_SCHEDULED), eq("/patient/sessions"));
        verify(notificationService, times(1)).sendNotificationToUser(
                eq("user-ther-88"), anyString(), anyString(), eq(com.ayursutra.constant.NotificationType.THERAPY_SCHEDULED), eq("/therapist/sessions"));
        verify(notificationService, never()).sendNotificationToUser(eq("pat-entity-1"), anyString(), anyString(), any(), anyString());
        verify(notificationService, never()).sendNotificationToUser(eq("ther-entity-1"), anyString(), anyString(), any(), anyString());
    }

    @Test
    @DisplayName("Database DuplicateKeyException during scheduling translates cleanly to DUPLICATE_SESSION")
    void duplicateKeyException_TranslatesToDuplicateSessionErrorCode() {
        when(therapyPlanRepository.findById("plan-1")).thenReturn(Optional.of(basePlan));
        when(therapyRepository.findById("th-abhyanga")).thenReturn(Optional.of(abhyanga));
        when(therapySessionService.getSessionsByTherapyPlan("plan-1")).thenReturn(List.of());
        when(therapyDependencyRepository.findByTherapyId("th-abhyanga")).thenReturn(List.of());
        when(therapyDependencyRepository.findByRelatedTherapyId("th-abhyanga")).thenReturn(List.of());
        when(therapistRepository.findAll()).thenReturn(List.of(skilledTherapist));
        when(therapySessionService.getSessionsByTherapist("ther-1")).thenReturn(List.of());
        when(roomRepository.findByTypeAndActiveTrue(RoomType.THERAPY_ROOM)).thenReturn(List.of(therapyRoom));
        when(therapySessionService.getSessionsByRoom("room-therapy")).thenReturn(List.of());
        when(therapySessionService.getSessionsByPatient("pat-1")).thenReturn(List.of());
        when(therapySessionService.createSession(any(TherapySessionRequest.class), eq(false)))
                .thenThrow(new DuplicateKeyException("E11000 duplicate key error collection: uniq_active_plan_therapy_day_seq"));

        SchedulingRequest req = new SchedulingRequest();
        req.setTherapyPlanId("plan-1");
        req.setTherapyId("th-abhyanga");
        req.setSessionDate(LocalDate.of(2026, 9, 10));
        req.setStartTime(LocalTime.of(9, 0));
        req.setDayNumber(1);
        req.setSequenceOrder(1);

        BadRequestException ex = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleTherapy(req));
        assertEquals(SchedulingErrorCode.DUPLICATE_SESSION, ex.getErrorCode());
    }

    @Test
    @DisplayName("Direct POST/PUT/PATCH paths enforce conflict validation, therapist ownership, and fast status updates")
    void directSessionPaths_EnforceValidationAndOwnershipWhilePreservingStatusUpdates() {
        when(therapyPlanRepository.findById("plan-1")).thenReturn(Optional.of(basePlan));
        when(therapyRepository.findById("th-abhyanga")).thenReturn(Optional.of(abhyanga));
        when(therapyDependencyRepository.findByTherapyId("th-abhyanga")).thenReturn(List.of());
        when(therapyDependencyRepository.findByRelatedTherapyId("th-abhyanga")).thenReturn(List.of());
        when(therapistRepository.findById("ther-1")).thenReturn(Optional.of(skilledTherapist));
        when(therapySessionService.getSessionsByTherapist("ther-1")).thenReturn(List.of());
        when(roomRepository.findById("room-therapy")).thenReturn(Optional.of(therapyRoom));
        when(therapySessionService.getSessionsByRoom("room-therapy")).thenReturn(List.of());
        when(therapySessionService.getSessionsByPatient("pat-1")).thenReturn(List.of());

        TherapySessionResponse existingResp = new TherapySessionResponse(
                "sess-direct-1", "plan-1", "pat-1", "ther-1", "room-therapy",
                "th-abhyanga", "Abhyanga", 1, 1,
                LocalDate.of(2026, 9, 10), LocalTime.of(9, 0), LocalTime.of(10, 0),
                60, null, TherapySessionStatus.SCHEDULED, null);
        when(therapySessionService.getSessionsByTherapyPlan("plan-1")).thenReturn(List.of(existingResp));

        // 1. Direct POST on already scheduled plan item rejects DUPLICATE_SESSION
        TherapySessionRequest dupDirect = new TherapySessionRequest();
        dupDirect.setTherapyPlanId("plan-1");
        dupDirect.setPatientId("pat-1");
        dupDirect.setTherapyId("th-abhyanga");
        dupDirect.setTherapyName("Abhyanga");
        dupDirect.setDayNumber(1);
        dupDirect.setSequenceOrder(1);
        dupDirect.setSessionDate(LocalDate.of(2026, 9, 10));
        dupDirect.setStartTime(LocalTime.of(11, 0));
        dupDirect.setPlannedDurationMinutes(60);

        BadRequestException dupEx = assertThrows(BadRequestException.class,
                () -> schedulingService.scheduleDirectSession(dupDirect));
        assertEquals(SchedulingErrorCode.DUPLICATE_SESSION, dupEx.getErrorCode());

        // 2. Status-only PUT succeeds cleanly without hitting duplicate check against itself
        TherapySessionRequest statusOnlyPut = new TherapySessionRequest();
        statusOnlyPut.setTherapyPlanId("plan-1");
        statusOnlyPut.setPatientId("pat-1");
        statusOnlyPut.setTherapistId("ther-1");
        statusOnlyPut.setRoomId("room-therapy");
        statusOnlyPut.setTherapyId("th-abhyanga");
        statusOnlyPut.setTherapyName("Abhyanga");
        statusOnlyPut.setDayNumber(1);
        statusOnlyPut.setSequenceOrder(1);
        statusOnlyPut.setSessionDate(LocalDate.of(2026, 9, 10));
        statusOnlyPut.setStartTime(LocalTime.of(9, 0));
        statusOnlyPut.setEndTime(LocalTime.of(10, 0));
        statusOnlyPut.setPlannedDurationMinutes(60);
        statusOnlyPut.setStatus(TherapySessionStatus.COMPLETED);
        statusOnlyPut.setNotes("Finished well");

        TherapySessionResponse completedResp = new TherapySessionResponse(
                "sess-direct-1", "plan-1", "pat-1", "ther-1", "room-therapy",
                "th-abhyanga", "Abhyanga", 1, 1,
                LocalDate.of(2026, 9, 10), LocalTime.of(9, 0), LocalTime.of(10, 0),
                60, null, TherapySessionStatus.COMPLETED, "Finished well");

        when(therapySessionService.getSessionById("sess-direct-1")).thenReturn(existingResp);
        when(therapySessionService.updateSession(eq("sess-direct-1"), eq(statusOnlyPut))).thenReturn(completedResp);

        TherapySessionResponse putResult = schedulingService.updateDirectSession("sess-direct-1", statusOnlyPut);
        assertEquals(TherapySessionStatus.COMPLETED, putResult.getStatus());

        // 3. Schedule-mutating PUT excludes existing session ID and updates time cleanly
        TherapySessionRequest reschedulePut = new TherapySessionRequest();
        reschedulePut.setTherapyPlanId("plan-1");
        reschedulePut.setPatientId("pat-1");
        reschedulePut.setTherapistId("ther-1");
        reschedulePut.setRoomId("room-therapy");
        reschedulePut.setTherapyId("th-abhyanga");
        reschedulePut.setTherapyName("Abhyanga");
        reschedulePut.setDayNumber(1);
        reschedulePut.setSequenceOrder(1);
        reschedulePut.setSessionDate(LocalDate.of(2026, 9, 10));
        reschedulePut.setStartTime(LocalTime.of(14, 0));
        reschedulePut.setPlannedDurationMinutes(60);
        reschedulePut.setStatus(TherapySessionStatus.SCHEDULED);

        when(therapySessionService.updateSession(eq("sess-direct-1"), any(TherapySessionRequest.class)))
                .thenReturn(existingResp);
        assertDoesNotThrow(() -> schedulingService.updateDirectSession("sess-direct-1", reschedulePut));

        // 4. Logged-in ROLE_THERAPIST cannot update or PATCH another therapist's session (403 AccessDenied)
        User therUser = new User();
        therUser.setId("u-ther-foreign");
        therUser.setEmail("other-ther@ayursutra.com");
        therUser.setRole(Role.THERAPIST);
        therUser.setEnabled(true);
        UserPrincipal therPrincipal = new UserPrincipal(therUser);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(therPrincipal, null, therPrincipal.getAuthorities())
        );

        Therapist otherTherapist = new Therapist();
        otherTherapist.setId("ther-other");
        otherTherapist.setUserId("u-ther-foreign");
        when(therapistRepository.findByUserId("u-ther-foreign")).thenReturn(Optional.of(otherTherapist));

        assertThrows(AccessDeniedException.class,
                () -> schedulingService.updateDirectSession("sess-direct-1", statusOnlyPut));
        assertThrows(AccessDeniedException.class,
                () -> schedulingService.updateDirectSessionStatus("sess-direct-1", "IN_PROGRESS", "Trying foreign update"));
    }

    @Test
    @DisplayName("SchedulingCoordinator throws SchedulingConflictException (SCHEDULER_BUSY) on lock timeout")
    @SuppressWarnings("unchecked")
    void coordinatorTimeout_ThrowsSchedulingConflictException() {
        MongoOperations mongoOps = org.mockito.Mockito.mock(MongoOperations.class);
        MongoCollection<Document> lockCol = org.mockito.Mockito.mock(MongoCollection.class);
        when(mongoOps.getCollection("scheduling_locks")).thenReturn(lockCol);
        when(lockCol.findOneAndUpdate(any(Bson.class), org.mockito.ArgumentMatchers.<List<Document>>any(), any(FindOneAndUpdateOptions.class)))
                .thenReturn(new Document("_id", "plan:busy").append("lockToken", "other-holder"));

        SchedulingCoordinator shortTimeoutCoordinator = new SchedulingCoordinator(mongoOps, 5000L, 0L, 120L);
        SchedulingConflictException busyEx = assertThrows(SchedulingConflictException.class,
                () -> shortTimeoutCoordinator.executeWithLocks(List.of("plan:busy"), () -> "never"));
        assertEquals(SchedulingErrorCode.SCHEDULER_BUSY, busyEx.getErrorCode());
    }

    @Test
    @DisplayName("Fail-closed behavior: unavailable, failed-start, failed-commit, and fenced transactions never write un-atomically or dispatch notifications")
    void failClosedTransactionSafety_PreventsUnsafeWritesAndPartialCommits() {
        when(therapyPlanRepository.findById("plan-1")).thenReturn(Optional.of(basePlan));
        when(therapyRepository.findById("th-abhyanga")).thenReturn(Optional.of(abhyanga));
        when(therapistRepository.findAll()).thenReturn(List.of(skilledTherapist));
        when(roomRepository.findByTypeAndActiveTrue(RoomType.THERAPY_ROOM)).thenReturn(List.of(therapyRoom));
        when(therapySessionService.getSessionsByTherapyPlan("plan-1")).thenReturn(List.of());
        when(therapySessionService.getSessionsByTherapist("ther-1")).thenReturn(List.of());
        when(therapySessionService.getSessionsByRoom("room-therapy")).thenReturn(List.of());
        when(therapySessionService.getSessionsByPatient("pat-1")).thenReturn(List.of());

        SchedulingRequest singleReq = new SchedulingRequest();
        singleReq.setTherapyPlanId("plan-1");
        singleReq.setTherapyId("th-abhyanga");
        singleReq.setSessionDate(LocalDate.of(2026, 9, 10));
        singleReq.setStartTime(LocalTime.of(9, 0));
        singleReq.setDayNumber(1);
        singleReq.setSequenceOrder(1);

        MultiDayScheduleRequest multiReq = new MultiDayScheduleRequest(
                "plan-1",
                List.of(new MultiDayScheduleRequest.MultiDaySessionRequest(
                        "th-abhyanga", LocalDate.of(2026, 9, 10), LocalTime.of(9, 0),
                        null, null, null, 1, 1))
        );

        TherapySessionRequest directPostReq = new TherapySessionRequest();
        directPostReq.setTherapyPlanId("plan-1");
        directPostReq.setPatientId("pat-1");
        directPostReq.setTherapyId("th-abhyanga");
        directPostReq.setTherapyName("Abhyanga");
        directPostReq.setDayNumber(1);
        directPostReq.setSequenceOrder(1);
        directPostReq.setSessionDate(LocalDate.of(2026, 9, 10));
        directPostReq.setStartTime(LocalTime.of(9, 0));
        directPostReq.setPlannedDurationMinutes(60);

        TherapySessionResponse existingResp = new TherapySessionResponse(
                "sess-fc-1", "plan-1", "pat-1", "ther-1", "room-therapy",
                "th-abhyanga", "Abhyanga", 1, 1,
                LocalDate.of(2026, 9, 10), LocalTime.of(9, 0), LocalTime.of(10, 0),
                60, null, TherapySessionStatus.CANCELLED, null);
        when(therapySessionService.getSessionById("sess-fc-1")).thenReturn(existingResp);

        // 1. Standalone MongoDB (no replica set -> transactions unavailable): ALL paths fail closed with ZERO writes
        MongoDatabaseFactory standaloneFactory = org.mockito.Mockito.mock(MongoDatabaseFactory.class);
        MongoDatabase standaloneDb = org.mockito.Mockito.mock(MongoDatabase.class);
        when(standaloneFactory.getMongoDatabase()).thenReturn(standaloneDb);
        when(standaloneDb.runCommand(any(Document.class))).thenReturn(new Document("isWritablePrimary", true)); // no setName

        SchedulingServiceImpl standaloneScheduling = new SchedulingServiceImpl(
                therapyPlanRepository, therapyRepository, therapistRepository, roomRepository,
                therapyDependencyRepository, therapySessionService,
                userSettingsRepository, userRepository, new SchedulingCoordinator(), transactionManager, standaloneFactory
        );
        MultiDayScheduleServiceImpl standaloneMulti = new MultiDayScheduleServiceImpl(
                therapyPlanRepository, standaloneScheduling, therapySessionService,
                transactionManager, standaloneFactory, new SchedulingCoordinator()
        );

        assertEquals(SchedulingErrorCode.TRANSACTIONS_UNAVAILABLE,
                assertThrows(SchedulingTransactionException.class, () -> standaloneScheduling.scheduleTherapy(singleReq)).getErrorCode());
        assertEquals(SchedulingErrorCode.TRANSACTIONS_UNAVAILABLE,
                assertThrows(SchedulingTransactionException.class, () -> standaloneMulti.generateSchedule(multiReq)).getErrorCode());
        assertEquals(SchedulingErrorCode.TRANSACTIONS_UNAVAILABLE,
                assertThrows(SchedulingTransactionException.class, () -> standaloneScheduling.scheduleDirectSession(directPostReq)).getErrorCode());
        assertEquals(SchedulingErrorCode.TRANSACTIONS_UNAVAILABLE,
                assertThrows(SchedulingTransactionException.class, () -> standaloneScheduling.updateDirectSessionStatus("sess-fc-1", "SCHEDULED", "reactivate")).getErrorCode());

        verify(therapySessionService, never()).createSession(any(), anyBoolean());
        verify(therapySessionService, never()).updateSessionStatus(anyString(), anyString(), any());

        // 2. Transaction start failure -> fails closed with TRANSACTION_FAILED & zero writes
        RecordingMongoTransactionManager failingStartTxManager = new RecordingMongoTransactionManager(mongoDatabaseFactory);
        failingStartTxManager.failOnBegin = true;
        SchedulingServiceImpl failingStartSvc = new SchedulingServiceImpl(
                therapyPlanRepository, therapyRepository, therapistRepository, roomRepository,
                therapyDependencyRepository, therapySessionService,
                userSettingsRepository, userRepository, new SchedulingCoordinator(), failingStartTxManager, mongoDatabaseFactory
        );
        SchedulingTransactionException startEx = assertThrows(SchedulingTransactionException.class,
                () -> failingStartSvc.scheduleTherapy(singleReq));
        assertEquals(SchedulingErrorCode.TRANSACTION_FAILED, startEx.getErrorCode());
        verify(therapySessionService, never()).createSession(any(), anyBoolean());

        // 3. Transaction commit failure -> fails closed with TRANSACTION_FAILED & zero notifications
        RecordingMongoTransactionManager failingCommitTxManager = new RecordingMongoTransactionManager(mongoDatabaseFactory);
        failingCommitTxManager.failOnCommit = true;
        SchedulingServiceImpl failingCommitSvc = new SchedulingServiceImpl(
                therapyPlanRepository, therapyRepository, therapistRepository, roomRepository,
                therapyDependencyRepository, therapySessionService,
                userSettingsRepository, userRepository, new SchedulingCoordinator(), failingCommitTxManager, mongoDatabaseFactory
        );
        when(therapySessionService.createSession(any(TherapySessionRequest.class), eq(false))).thenReturn(existingResp);
        SchedulingTransactionException commitEx = assertThrows(SchedulingTransactionException.class,
                () -> failingCommitSvc.scheduleTherapy(singleReq));
        assertEquals(SchedulingErrorCode.TRANSACTION_FAILED, commitEx.getErrorCode());
        verify(therapySessionService, never()).sendScheduledNotifications(any());

        // 4. Fencing barrier failure -> triggers transaction rollback & throws SCHEDULER_BUSY
        int rollbacksBeforeFence = transactionManager.rollbacks;
        SchedulingCoordinator failingFenceCoord = org.mockito.Mockito.mock(SchedulingCoordinator.class);
        when(failingFenceCoord.executeWithLocks(anyCollection(), any())).thenAnswer(inv -> {
            java.util.function.Supplier<?> s = inv.getArgument(1);
            return s.get();
        });
        doThrow(new SchedulingConflictException(SchedulingErrorCode.SCHEDULER_BUSY, "Stale fence"))
                .when(failingFenceCoord).assertActiveLeaseAndAdvanceFences();
        SchedulingServiceImpl fencedSvc = new SchedulingServiceImpl(
                therapyPlanRepository, therapyRepository, therapistRepository, roomRepository,
                therapyDependencyRepository, therapySessionService,
                userSettingsRepository, userRepository, failingFenceCoord, transactionManager, mongoDatabaseFactory
        );
        SchedulingConflictException fenceEx = assertThrows(SchedulingConflictException.class,
                () -> fencedSvc.scheduleTherapy(singleReq));
        assertEquals(SchedulingErrorCode.SCHEDULER_BUSY, fenceEx.getErrorCode());
        assertEquals(rollbacksBeforeFence + 1, transactionManager.rollbacks);
        verify(therapySessionService, never()).sendScheduledNotifications(any());
    }
}
