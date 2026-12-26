package com.ayursutra.scheduler;

import com.ayursutra.constant.TherapySessionStatus;
import com.ayursutra.dto.request.MultiDayScheduleRequest;
import com.ayursutra.dto.request.TherapySessionRequest;
import com.ayursutra.dto.response.MultiDayScheduleResponse;
import com.ayursutra.dto.response.TherapySessionResponse;
import com.ayursutra.entity.TherapyPlan;
import com.ayursutra.entity.TherapyPlanItem;
import com.ayursutra.exception.BadRequestException;
import com.ayursutra.repository.TherapyPlanRepository;
import com.ayursutra.service.TherapySessionService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.MongoDatabaseFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;

@Slf4j
@Service
public class MultiDayScheduleServiceImpl
        implements MultiDayScheduleService {

    private final TherapyPlanRepository therapyPlanRepository;
    private final SchedulingService schedulingService;
    private final TherapySessionService therapySessionService;
    private final PlatformTransactionManager transactionManager;
    private final MongoDatabaseFactory mongoDatabaseFactory;
    private final SchedulingCoordinator schedulingCoordinator;

    public MultiDayScheduleServiceImpl(
            TherapyPlanRepository therapyPlanRepository,
            SchedulingService schedulingService) {
        this(therapyPlanRepository, schedulingService, null, null, null, null);
    }

    public MultiDayScheduleServiceImpl(
            TherapyPlanRepository therapyPlanRepository,
            SchedulingService schedulingService,
            TherapySessionService therapySessionService,
            PlatformTransactionManager transactionManager,
            MongoDatabaseFactory mongoDatabaseFactory) {
        this(therapyPlanRepository, schedulingService, therapySessionService,
                transactionManager, mongoDatabaseFactory, null);
    }

    @Autowired
    public MultiDayScheduleServiceImpl(
            TherapyPlanRepository therapyPlanRepository,
            SchedulingService schedulingService,
            @Autowired(required = false) TherapySessionService therapySessionService,
            @Autowired(required = false) PlatformTransactionManager transactionManager,
            @Autowired(required = false) MongoDatabaseFactory mongoDatabaseFactory,
            @Autowired(required = false) SchedulingCoordinator schedulingCoordinator) {
        this.therapyPlanRepository = therapyPlanRepository;
        this.schedulingService = schedulingService;
        this.therapySessionService = therapySessionService;
        this.transactionManager = transactionManager;
        this.mongoDatabaseFactory = mongoDatabaseFactory;
        this.schedulingCoordinator = schedulingCoordinator != null ? schedulingCoordinator : new SchedulingCoordinator();
    }

    @Override
    public MultiDayScheduleResponse generateSchedule(
            MultiDayScheduleRequest request) {

        // -------------------------------------------------
        // 1. Validate Request Envelope & Plan
        // -------------------------------------------------

        if (request == null) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Multi-day schedule request is required."
            );
        }

        if (request.getTherapyPlanId() == null || request.getTherapyPlanId().isBlank()) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Therapy plan ID is required."
            );
        }

        if (request.getSessions() == null || request.getSessions().isEmpty()) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "At least one session is required."
            );
        }

        String therapyPlanId = request.getTherapyPlanId();

        TherapyPlan plan = therapyPlanRepository.findById(therapyPlanId)
                .orElseThrow(() -> new BadRequestException(
                        SchedulingErrorCode.INVALID_SEQUENCE,
                        "Therapy plan not found with ID: " + therapyPlanId
                ));

        if (plan.getStartDate() == null || plan.getEndDate() == null) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Therapy plan must have start date and end date."
            );
        }

        if (plan.getEndDate().isBefore(plan.getStartDate())) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Therapy plan end date cannot be before start date."
            );
        }

        if (plan.getTherapies() == null || plan.getTherapies().isEmpty()) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Therapy plan does not contain any therapies."
            );
        }

        // -------------------------------------------------
        // 2. Sort Incoming Sessions Chronologically for Accurate Batch Dry-Run
        // -------------------------------------------------

        List<MultiDayScheduleRequest.MultiDaySessionRequest> orderedRequests =
                new ArrayList<>(request.getSessions());

        for (MultiDayScheduleRequest.MultiDaySessionRequest sr : orderedRequests) {
            if (sr.getTherapyId() == null || sr.getTherapyId().isBlank()) {
                throw new BadRequestException(
                        SchedulingErrorCode.INVALID_SEQUENCE,
                        "Therapy ID is required for every session."
                );
            }
            if (sr.getSessionDate() == null) {
                throw new BadRequestException(
                        SchedulingErrorCode.INVALID_SEQUENCE,
                        "Session date is required for every therapy."
                );
            }
            if (sr.getStartTime() == null) {
                throw new BadRequestException(
                        SchedulingErrorCode.INVALID_SEQUENCE,
                        "Start time is required for every therapy."
                );
            }
        }

        orderedRequests.sort(Comparator
                .comparing(MultiDayScheduleRequest.MultiDaySessionRequest::getSessionDate)
                .thenComparing(MultiDayScheduleRequest.MultiDaySessionRequest::getStartTime)
                .thenComparing(MultiDayScheduleRequest.MultiDaySessionRequest::getDayNumber,
                        Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(MultiDayScheduleRequest.MultiDaySessionRequest::getSequenceOrder,
                        Comparator.nullsLast(Comparator.naturalOrder())));

        List<LocalDate> requestedDates = orderedRequests.stream()
                .map(MultiDayScheduleRequest.MultiDaySessionRequest::getSessionDate)
                .toList();

        List<String> lockKeys = SchedulingSupport.buildLockKeys(
                therapyPlanId,
                plan.getPatientId(),
                requestedDates
        );

        List<TherapySessionResponse> createdSessions = schedulingCoordinator.executeWithLocks(
                lockKeys,
                () -> validateAndPersistBatch(plan, therapyPlanId, orderedRequests)
        );

        // Notifications are dispatched ONLY AFTER persistence/commit succeeds and never invalidate committed sessions
        if (therapySessionService != null) {
            try {
                therapySessionService.sendScheduledNotifications(createdSessions);
            } catch (Exception ex) {
                log.warn("Post-commit notification dispatch failed for planId={}: {}", therapyPlanId, ex.getMessage());
            }
        }

        return new MultiDayScheduleResponse(
                true,
                "Multi-day schedule generated successfully",
                therapyPlanId,
                createdSessions.size(),
                createdSessions
        );
    }

    private List<TherapySessionResponse> validateAndPersistBatch(
            TherapyPlan plan,
            String therapyPlanId,
            List<MultiDayScheduleRequest.MultiDaySessionRequest> orderedRequests) {

        // -------------------------------------------------
        // PHASE 1: DRY-RUN VALIDATION (NO DB WRITES)
        // -------------------------------------------------

        List<TherapyPlanItem> planTherapies = new ArrayList<>(plan.getTherapies());
        planTherapies.sort(Comparator
                .comparing(TherapyPlanItem::getDay, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(TherapyPlanItem::getSequenceOrder, Comparator.nullsLast(Comparator.naturalOrder())));

        List<TherapySessionRequest> validatedSessionRequests = new ArrayList<>();
        List<TherapySessionResponse> stagedBatchSessions = new ArrayList<>();

        for (int i = 0; i < orderedRequests.size(); i++) {
            MultiDayScheduleRequest.MultiDaySessionRequest sessionRequest = orderedRequests.get(i);

            SchedulingRequest schedulingRequest = new SchedulingRequest();
            schedulingRequest.setTherapyPlanId(therapyPlanId);
            schedulingRequest.setTherapyId(sessionRequest.getTherapyId());
            schedulingRequest.setSessionDate(sessionRequest.getSessionDate());
            schedulingRequest.setStartTime(sessionRequest.getStartTime());
            schedulingRequest.setDayNumber(sessionRequest.getDayNumber());
            schedulingRequest.setSequenceOrder(sessionRequest.getSequenceOrder());

            if (sessionRequest.getTherapistId() != null && !sessionRequest.getTherapistId().isBlank()) {
                schedulingRequest.setTherapistId(sessionRequest.getTherapistId());
            }
            if (sessionRequest.getRoomId() != null && !sessionRequest.getRoomId().isBlank()) {
                schedulingRequest.setRoomId(sessionRequest.getRoomId());
            }

            // Use exact plan item day/name for default notes if notes are blank
            TherapyPlanItem matchedItem = findMatchedItemForNotes(planTherapies, sessionRequest);
            if (sessionRequest.getNotes() != null && !sessionRequest.getNotes().isBlank()) {
                schedulingRequest.setNotes(sessionRequest.getNotes());
            } else if (matchedItem != null) {
                schedulingRequest.setNotes(
                        "MULTI-DAY SCHEDULE - DAY "
                                + matchedItem.getDay()
                                + " - "
                                + matchedItem.getTherapyName()
                );
            }

            TherapySessionRequest prepared =
                    schedulingService.validateAndPrepareSession(schedulingRequest, stagedBatchSessions);

            validatedSessionRequests.add(prepared);
            stagedBatchSessions.add(toStagedSessionResponse("STAGED-" + i, prepared));
        }

        // -------------------------------------------------
        // PHASE 2: ATOMIC PERSISTENCE
        // -------------------------------------------------

        return persistAtomically(validatedSessionRequests, orderedRequests);
    }

    private List<TherapySessionResponse> persistAtomically(
            List<TherapySessionRequest> validatedSessionRequests,
            List<MultiDayScheduleRequest.MultiDaySessionRequest> originalRequests) {

        if (therapySessionService == null) {
            // Legacy 2-arg constructor test fallback
            List<TherapySessionResponse> created = new ArrayList<>();
            for (MultiDayScheduleRequest.MultiDaySessionRequest sessionRequest : originalRequests) {
                SchedulingRequest req = new SchedulingRequest();
                req.setTherapyPlanId(validatedSessionRequests.get(0).getTherapyPlanId());
                req.setTherapyId(sessionRequest.getTherapyId());
                req.setSessionDate(sessionRequest.getSessionDate());
                req.setStartTime(sessionRequest.getStartTime());
                req.setTherapistId(sessionRequest.getTherapistId());
                req.setRoomId(sessionRequest.getRoomId());
                req.setNotes(sessionRequest.getNotes());
                req.setDayNumber(sessionRequest.getDayNumber());
                req.setSequenceOrder(sessionRequest.getSequenceOrder());
                SchedulingResponse res = schedulingService.scheduleTherapy(req);
                if (res != null && res.getSession() != null) {
                    created.add(res.getSession());
                }
            }
            return created;
        }

        return SchedulingSupport.executeTransactionally(
                transactionManager,
                mongoDatabaseFactory,
                schedulingCoordinator,
                true,
                () -> {
                    List<TherapySessionResponse> savedInTx = new ArrayList<>();
                    for (TherapySessionRequest req : validatedSessionRequests) {
                        savedInTx.add(therapySessionService.createSession(req, false));
                    }
                    return savedInTx;
                }
        );
    }

    private TherapyPlanItem findMatchedItemForNotes(
            List<TherapyPlanItem> planTherapies,
            MultiDayScheduleRequest.MultiDaySessionRequest sessionRequest) {

        if (sessionRequest.getDayNumber() != null && sessionRequest.getSequenceOrder() != null) {
            return planTherapies.stream()
                    .filter(item -> Objects.equals(item.getTherapyId(), sessionRequest.getTherapyId())
                            && Objects.equals(item.getDay(), sessionRequest.getDayNumber())
                            && Objects.equals(item.getSequenceOrder(), sessionRequest.getSequenceOrder()))
                    .findFirst()
                    .orElse(null);
        }
        if (sessionRequest.getDayNumber() != null) {
            return planTherapies.stream()
                    .filter(item -> Objects.equals(item.getTherapyId(), sessionRequest.getTherapyId())
                            && Objects.equals(item.getDay(), sessionRequest.getDayNumber()))
                    .findFirst()
                    .orElse(null);
        }
        return planTherapies.stream()
                .filter(item -> Objects.equals(item.getTherapyId(), sessionRequest.getTherapyId()))
                .findFirst()
                .orElse(null);
    }

    private TherapySessionResponse toStagedSessionResponse(String stagedId, TherapySessionRequest req) {
        return new TherapySessionResponse(
                stagedId,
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
                req.getActualDurationMinutes(),
                req.getStatus() != null ? req.getStatus() : TherapySessionStatus.PLANNED,
                req.getNotes()
        );
    }
}
