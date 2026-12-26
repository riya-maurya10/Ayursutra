package com.ayursutra.scheduler;

import com.ayursutra.constant.RoomType;
import com.ayursutra.constant.TherapySessionStatus;
import com.ayursutra.constant.VerificationStatus;
import com.ayursutra.dto.request.TherapySessionRequest;
import com.ayursutra.dto.response.TherapySessionResponse;
import com.ayursutra.entity.Room;
import com.ayursutra.entity.Therapist;
import com.ayursutra.entity.Therapy;
import com.ayursutra.entity.TherapyDependency;
import com.ayursutra.entity.TherapyPlan;
import com.ayursutra.entity.TherapyPlanItem;
import com.ayursutra.entity.User;
import com.ayursutra.entity.UserSettings;
import com.ayursutra.exception.BadRequestException;
import com.ayursutra.repository.RoomRepository;
import com.ayursutra.repository.TherapistRepository;
import com.ayursutra.repository.TherapyDependencyRepository;
import com.ayursutra.repository.TherapyPlanRepository;
import com.ayursutra.repository.TherapyRepository;
import com.ayursutra.repository.UserRepository;
import com.ayursutra.repository.UserSettingsRepository;
import com.ayursutra.security.UserPrincipal;
import com.ayursutra.service.TherapySessionService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.MongoDatabaseFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

@Slf4j
@Service
public class SchedulingServiceImpl
        implements SchedulingService {

    private final TherapyPlanRepository therapyPlanRepository;

    private final TherapyRepository therapyRepository;

    private final TherapistRepository therapistRepository;

    private final RoomRepository roomRepository;

    private final TherapyDependencyRepository therapyDependencyRepository;

    private final TherapySessionService therapySessionService;

    private final UserSettingsRepository userSettingsRepository;

    private final UserRepository userRepository;

    private final SchedulingCoordinator schedulingCoordinator;

    private final PlatformTransactionManager transactionManager;

    private final MongoDatabaseFactory mongoDatabaseFactory;

    public SchedulingServiceImpl(
            TherapyPlanRepository therapyPlanRepository,
            TherapyRepository therapyRepository,
            TherapistRepository therapistRepository,
            RoomRepository roomRepository,
            TherapyDependencyRepository therapyDependencyRepository,
            TherapySessionService therapySessionService) {
        this(therapyPlanRepository, therapyRepository, therapistRepository, roomRepository,
                therapyDependencyRepository, therapySessionService,
                null, null, new SchedulingCoordinator(), null, null);
    }

    @Autowired
    public SchedulingServiceImpl(
            TherapyPlanRepository therapyPlanRepository,
            TherapyRepository therapyRepository,
            TherapistRepository therapistRepository,
            RoomRepository roomRepository,
            TherapyDependencyRepository therapyDependencyRepository,
            TherapySessionService therapySessionService,
            @Autowired(required = false) UserSettingsRepository userSettingsRepository,
            @Autowired(required = false) UserRepository userRepository,
            @Autowired(required = false) SchedulingCoordinator schedulingCoordinator,
            @Autowired(required = false) PlatformTransactionManager transactionManager,
            @Autowired(required = false) MongoDatabaseFactory mongoDatabaseFactory) {
        this.therapyPlanRepository = therapyPlanRepository;
        this.therapyRepository = therapyRepository;
        this.therapistRepository = therapistRepository;
        this.roomRepository = roomRepository;
        this.therapyDependencyRepository = therapyDependencyRepository;
        this.therapySessionService = therapySessionService;
        this.userSettingsRepository = userSettingsRepository;
        this.userRepository = userRepository;
        this.schedulingCoordinator = schedulingCoordinator != null ? schedulingCoordinator : new SchedulingCoordinator();
        this.transactionManager = transactionManager;
        this.mongoDatabaseFactory = mongoDatabaseFactory;
    }


    @Override
    public SchedulingResponse scheduleTherapy(
            SchedulingRequest request) {

        String patientId = (request != null && request.getTherapyPlanId() != null)
                ? therapyPlanRepository.findById(request.getTherapyPlanId())
                        .map(TherapyPlan::getPatientId)
                        .orElse(null)
                : null;

        List<String> lockKeys = SchedulingSupport.buildLockKeys(
                request != null ? request.getTherapyPlanId() : null,
                patientId,
                (request != null && request.getSessionDate() != null)
                        ? List.of(request.getSessionDate())
                        : Collections.emptyList()
        );

        TherapySessionResponse savedSession = schedulingCoordinator.executeWithLocks(
                lockKeys,
                () -> executeSingleScheduleTransactionally(request)
        );

        // Notifications are dispatched ONLY AFTER commit/persistence and never invalidate a committed session
        try {
            therapySessionService.sendScheduledNotifications(List.of(savedSession));
        } catch (Exception ex) {
            log.warn("Post-commit notification dispatch failed for sessionId={}: {}",
                    savedSession != null ? savedSession.getId() : null, ex.getMessage());
        }

        return new SchedulingResponse(
                true,
                "Therapy scheduled successfully",
                savedSession
        );
    }

    private TherapySessionResponse executeSingleScheduleTransactionally(SchedulingRequest request) {
        return SchedulingSupport.executeTransactionally(
                transactionManager,
                mongoDatabaseFactory,
                schedulingCoordinator,
                true,
                () -> {
                    TherapySessionRequest sessionRequest =
                            validateAndPrepareSession(request, Collections.emptyList(), null);
                    return therapySessionService.createSession(sessionRequest, false);
                }
        );
    }

    @Override
    public TherapySessionResponse scheduleDirectSession(TherapySessionRequest request) {
        if (request == null || request.getStartTime() == null) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Start time is required to schedule a therapy session."
            );
        }

        String planPatientId = (request.getTherapyPlanId() != null)
                ? therapyPlanRepository.findById(request.getTherapyPlanId())
                        .map(TherapyPlan::getPatientId)
                        .orElse(null)
                : null;

        if (planPatientId != null && request.getPatientId() != null
                && !Objects.equals(planPatientId, request.getPatientId())) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Patient ID does not match the selected therapy plan."
            );
        }

        String lockPatientId = planPatientId != null ? planPatientId : request.getPatientId();
        List<String> lockKeys = SchedulingSupport.buildLockKeys(
                request.getTherapyPlanId(),
                lockPatientId,
                request.getSessionDate() != null ? List.of(request.getSessionDate()) : Collections.emptyList()
        );

        TherapySessionResponse saved = schedulingCoordinator.executeWithLocks(
                lockKeys,
                () -> SchedulingSupport.executeTransactionally(
                        transactionManager,
                        mongoDatabaseFactory,
                        schedulingCoordinator,
                        true,
                        () -> {
                            TherapySessionRequest prepared = prepareDirectCreateRequest(request);
                            return therapySessionService.createSession(prepared, false);
                        }
                )
        );

        if (saved != null && saved.getStatus() != TherapySessionStatus.CANCELLED
                && saved.getStatus() != TherapySessionStatus.SKIPPED) {
            try {
                therapySessionService.sendScheduledNotifications(List.of(saved));
            } catch (Exception ex) {
                log.warn("Post-commit notification dispatch failed for direct sessionId={}: {}",
                        saved.getId(), ex.getMessage());
            }
        }
        return saved;
    }

    @Override
    public TherapySessionResponse updateDirectSession(String id, TherapySessionRequest request) {
        TherapySessionResponse existing = therapySessionService.getSessionById(id);
        verifyTherapistMutationOwnershipIfTherapist(existing.getTherapistId());

        if (isCurrentUserTherapist() && !Objects.equals(existing.getTherapistId(), request.getTherapistId())) {
            throw new AccessDeniedException("Access Denied: Therapists cannot reassign therapy sessions.");
        }

        if (!isScheduleMutationOrReactivation(existing, request)) {
            return SchedulingSupport.executeTransactionally(
                    transactionManager,
                    mongoDatabaseFactory,
                    schedulingCoordinator,
                    false,
                    () -> therapySessionService.updateSession(id, request)
            );
        }

        Set<String> lockKeys = new LinkedHashSet<>();
        lockKeys.addAll(SchedulingSupport.buildLockKeys(
                existing.getTherapyPlanId(),
                existing.getPatientId(),
                existing.getSessionDate() != null ? List.of(existing.getSessionDate()) : Collections.emptyList()
        ));
        lockKeys.addAll(SchedulingSupport.buildLockKeys(
                request.getTherapyPlanId(),
                request.getPatientId(),
                request.getSessionDate() != null ? List.of(request.getSessionDate()) : Collections.emptyList()
        ));

        return schedulingCoordinator.executeWithLocks(
                lockKeys,
                () -> SchedulingSupport.executeTransactionally(
                        transactionManager,
                        mongoDatabaseFactory,
                        schedulingCoordinator,
                        true,
                        () -> {
                            TherapySessionRequest prepared = prepareDirectUpdateRequest(id, existing, request);
                            return therapySessionService.updateSession(id, prepared);
                        }
                )
        );
    }

    @Override
    public TherapySessionResponse updateDirectSessionStatus(String id, String status, String notes) {
        TherapySessionResponse existing = therapySessionService.getSessionById(id);
        verifyTherapistMutationOwnershipIfTherapist(existing.getTherapistId());

        TherapySessionStatus targetStatus = null;
        if (status != null && !status.isBlank()) {
            try {
                targetStatus = TherapySessionStatus.valueOf(status.trim().toUpperCase());
            } catch (IllegalArgumentException ex) {
                throw new BadRequestException(
                        SchedulingErrorCode.INVALID_SEQUENCE,
                        "Invalid therapy session status: " + status
                );
            }
        }

        boolean existingInactive = existing.getStatus() == TherapySessionStatus.CANCELLED
                || existing.getStatus() == TherapySessionStatus.SKIPPED;
        boolean reactivating = existingInactive
                && targetStatus != null
                && targetStatus != TherapySessionStatus.CANCELLED
                && targetStatus != TherapySessionStatus.SKIPPED;

        if (!reactivating) {
            TherapySessionResponse updated = SchedulingSupport.executeTransactionally(
                    transactionManager,
                    mongoDatabaseFactory,
                    schedulingCoordinator,
                    false,
                    () -> therapySessionService.updateSessionStatus(id, status, notes, false)
            );
            try {
                therapySessionService.sendStatusNotification(updated);
            } catch (Exception ex) {
                log.warn("Post-commit status notification dispatch failed for sessionId={}: {}",
                        id, ex.getMessage());
            }
            return updated;
        }

        if (existing.getStartTime() == null) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Cannot reactivate a session without a valid start time."
            );
        }

        List<String> lockKeys = SchedulingSupport.buildLockKeys(
                existing.getTherapyPlanId(),
                existing.getPatientId(),
                existing.getSessionDate() != null ? List.of(existing.getSessionDate()) : Collections.emptyList()
        );

        TherapySessionResponse updated = schedulingCoordinator.executeWithLocks(
                lockKeys,
                () -> SchedulingSupport.executeTransactionally(
                        transactionManager,
                        mongoDatabaseFactory,
                        schedulingCoordinator,
                        true,
                        () -> {
                            SchedulingRequest schedReq = toSchedulingRequest(existing);
                            validateAndPrepareSession(schedReq, Collections.emptyList(), id);
                            return therapySessionService.updateSessionStatus(id, status, notes, false);
                        }
                )
        );
        try {
            therapySessionService.sendStatusNotification(updated);
        } catch (Exception ex) {
            log.warn("Post-commit status notification dispatch failed for reactivated sessionId={}: {}",
                    id, ex.getMessage());
        }
        return updated;
    }

    private TherapySessionRequest prepareDirectCreateRequest(TherapySessionRequest request) {
        SchedulingRequest schedReq = toSchedulingRequest(request);
        TherapySessionRequest prepared = validateAndPrepareSession(schedReq, Collections.emptyList(), null);
        if (request.getPatientId() != null && !Objects.equals(request.getPatientId(), prepared.getPatientId())) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Patient ID does not match the selected therapy plan."
            );
        }
        if (request.getStatus() != null) {
            prepared.setStatus(request.getStatus());
        }
        prepared.setActualDurationMinutes(request.getActualDurationMinutes());
        return prepared;
    }

    private TherapySessionRequest prepareDirectUpdateRequest(
            String id,
            TherapySessionResponse existing,
            TherapySessionRequest request) {
        TherapySessionStatus targetStatus = request.getStatus() != null ? request.getStatus() : existing.getStatus();
        if (targetStatus == TherapySessionStatus.CANCELLED || targetStatus == TherapySessionStatus.SKIPPED) {
            return request;
        }
        if (request.getStartTime() == null) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Start time is required when updating schedule details."
            );
        }
        SchedulingRequest schedReq = toSchedulingRequest(request);
        TherapySessionRequest prepared = validateAndPrepareSession(schedReq, Collections.emptyList(), id);
        if (request.getPatientId() != null && !Objects.equals(request.getPatientId(), prepared.getPatientId())) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Patient ID does not match the selected therapy plan."
            );
        }
        if (targetStatus != null) {
            prepared.setStatus(targetStatus);
        }
        prepared.setActualDurationMinutes(request.getActualDurationMinutes());
        return prepared;
    }

    private boolean isScheduleMutationOrReactivation(
            TherapySessionResponse existing,
            TherapySessionRequest request) {
        boolean scheduleFieldsChanged =
                !Objects.equals(existing.getTherapyPlanId(), request.getTherapyPlanId())
                        || !Objects.equals(existing.getPatientId(), request.getPatientId())
                        || !Objects.equals(existing.getTherapyId(), request.getTherapyId())
                        || !Objects.equals(existing.getTherapistId(), request.getTherapistId())
                        || !Objects.equals(existing.getRoomId(), request.getRoomId())
                        || !Objects.equals(existing.getDayNumber(), request.getDayNumber())
                        || !Objects.equals(existing.getSequenceOrder(), request.getSequenceOrder())
                        || !Objects.equals(existing.getSessionDate(), request.getSessionDate())
                        || !Objects.equals(existing.getStartTime(), request.getStartTime())
                        || !Objects.equals(existing.getPlannedDurationMinutes(), request.getPlannedDurationMinutes())
                        || (request.getEndTime() != null && !Objects.equals(existing.getEndTime(), request.getEndTime()));

        if (scheduleFieldsChanged) {
            return true;
        }

        boolean existingInactive = existing.getStatus() == TherapySessionStatus.CANCELLED
                || existing.getStatus() == TherapySessionStatus.SKIPPED;
        TherapySessionStatus targetStatus = request.getStatus() != null ? request.getStatus() : existing.getStatus();
        return existingInactive
                && targetStatus != null
                && targetStatus != TherapySessionStatus.CANCELLED
                && targetStatus != TherapySessionStatus.SKIPPED;
    }

    private SchedulingRequest toSchedulingRequest(TherapySessionRequest req) {
        SchedulingRequest sched = new SchedulingRequest();
        sched.setTherapyPlanId(req.getTherapyPlanId());
        sched.setTherapyId(req.getTherapyId());
        sched.setTherapistId(req.getTherapistId());
        sched.setRoomId(req.getRoomId());
        sched.setDayNumber(req.getDayNumber());
        sched.setSequenceOrder(req.getSequenceOrder());
        sched.setSessionDate(req.getSessionDate());
        sched.setStartTime(req.getStartTime());
        sched.setNotes(req.getNotes());
        return sched;
    }

    private SchedulingRequest toSchedulingRequest(TherapySessionResponse existing) {
        SchedulingRequest sched = new SchedulingRequest();
        sched.setTherapyPlanId(existing.getTherapyPlanId());
        sched.setTherapyId(existing.getTherapyId());
        sched.setTherapistId(existing.getTherapistId());
        sched.setRoomId(existing.getRoomId());
        sched.setDayNumber(existing.getDayNumber());
        sched.setSequenceOrder(existing.getSequenceOrder());
        sched.setSessionDate(existing.getSessionDate());
        sched.setStartTime(existing.getStartTime());
        sched.setNotes(existing.getNotes());
        return sched;
    }

    private boolean isCurrentUserTherapist() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            return false;
        }
        return principal.getAuthorities().stream()
                .anyMatch(a -> "ROLE_THERAPIST".equals(a.getAuthority()));
    }

    private void verifyTherapistMutationOwnershipIfTherapist(String targetTherapistId) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            return;
        }
        boolean isTherapist = principal.getAuthorities().stream()
                .anyMatch(a -> "ROLE_THERAPIST".equals(a.getAuthority()));
        if (!isTherapist) {
            return;
        }
        String userId = principal.getUser().getId();
        var therapist = therapistRepository.findByUserId(userId)
                .orElseThrow(() -> new AccessDeniedException("Access Denied: Therapist profile not found."));
        if (!Objects.equals(targetTherapistId, therapist.getId())) {
            throw new AccessDeniedException("Access Denied: You can only update your own assigned therapy sessions.");
        }
    }

    @Override
    public TherapySessionRequest validateAndPrepareSession(
            SchedulingRequest request,
            List<TherapySessionResponse> stagedBatchSessions) {
        return validateAndPrepareSession(request, stagedBatchSessions, null);
    }

    @Override
    public TherapySessionRequest validateAndPrepareSession(
            SchedulingRequest request,
            List<TherapySessionResponse> stagedBatchSessions,
            String excludeSessionId) {

        List<TherapySessionResponse> staged =
                stagedBatchSessions != null ? stagedBatchSessions : Collections.emptyList();

        // -------------------------------------------------
        // 1. Validate Therapy Plan
        // -------------------------------------------------

        TherapyPlan therapyPlan =
                therapyPlanRepository
                        .findById(request.getTherapyPlanId())
                        .orElseThrow(() ->
                                new BadRequestException(
                                        SchedulingErrorCode.INVALID_SEQUENCE,
                                        "Therapy plan not found with ID: "
                                                + request.getTherapyPlanId()
                                )
                        );

        if ("CANCELLED".equalsIgnoreCase(therapyPlan.getStatus())) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Invalid Sequence: Cannot schedule sessions for a cancelled therapy plan."
            );
        }

        // -------------------------------------------------
        // 2. Validate Session Date against Plan Range
        // -------------------------------------------------

        if (therapyPlan.getStartDate() != null &&
                request.getSessionDate()
                        .isBefore(therapyPlan.getStartDate())) {

            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Invalid Sequence: Session date "
                            + request.getSessionDate()
                            + " cannot be before therapy plan start date ("
                            + therapyPlan.getStartDate()
                            + ")."
            );
        }

        if (therapyPlan.getEndDate() != null &&
                request.getSessionDate()
                        .isAfter(therapyPlan.getEndDate())) {

            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Invalid Sequence: Session date "
                            + request.getSessionDate()
                            + " cannot be after therapy plan end date ("
                            + therapyPlan.getEndDate()
                            + ")."
            );
        }

        // -------------------------------------------------
        // 3. Validate Therapy & Active Status
        // -------------------------------------------------

        Therapy therapy =
                therapyRepository
                        .findById(request.getTherapyId())
                        .orElseThrow(() ->
                                new BadRequestException(
                                        SchedulingErrorCode.INVALID_SEQUENCE,
                                        "Therapy not found with ID: "
                                                + request.getTherapyId()
                                )
                        );

        if (!Boolean.TRUE.equals(therapy.getActive())) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Therapy " + therapy.getName() + " is not active."
            );
        }

        // -------------------------------------------------
        // 4. Collect Active Plan Sessions (DB + Staged)
        // -------------------------------------------------

        List<TherapySessionResponse> activePlanSessions =
                mergeActiveSessions(
                        therapySessionService.getSessionsByTherapyPlan(therapyPlan.getId()),
                        staged.stream()
                                .filter(s -> Objects.equals(s.getTherapyPlanId(), therapyPlan.getId()))
                                .toList(),
                        excludeSessionId
                );

        // -------------------------------------------------
        // 5. Match Exact Plan Item (therapyId + day + sequenceOrder)
        // -------------------------------------------------

        TherapyPlanItem matchedPlanItem =
                resolvePlanItem(therapyPlan, request, therapy, activePlanSessions);

        // -------------------------------------------------
        // 6. Determine Day Number, Sequence Order & Duration
        // -------------------------------------------------

        int dayNumber = resolveDayNumber(matchedPlanItem, request, therapyPlan);
        int sequenceOrder = resolveSequenceOrder(matchedPlanItem, request, dayNumber, activePlanSessions);

        Integer duration = (matchedPlanItem != null
                && matchedPlanItem.getDurationMinutes() != null
                && matchedPlanItem.getDurationMinutes() > 0)
                ? matchedPlanItem.getDurationMinutes()
                : therapy.getDurationMinutes();

        if (duration == null || duration <= 0 || duration >= 1440) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Therapy duration must be between 1 and 1439 minutes for " + therapy.getName()
            );
        }

        LocalTime endTime = request.getStartTime().plusMinutes(duration);

        // -------------------------------------------------
        // 7. Duplicate Session Check (Plan Item & Exact Slot)
        // -------------------------------------------------

        checkForDuplicateSession(
                therapy,
                matchedPlanItem,
                dayNumber,
                sequenceOrder,
                request,
                activePlanSessions
        );

        // -------------------------------------------------
        // 8. Validate Intra-Day Sequence Ordering
        // -------------------------------------------------

        validateDaySequenceOrder(
                therapy,
                dayNumber,
                sequenceOrder,
                request.getSessionDate(),
                request.getStartTime(),
                endTime,
                activePlanSessions
        );

        // -------------------------------------------------
        // 9. Validate Clinical Therapy Dependencies
        // -------------------------------------------------

        validateTherapyDependencies(
                therapy.getId(),
                therapy.getName(),
                request.getSessionDate(),
                request.getStartTime(),
                activePlanSessions
        );

        // -------------------------------------------------
        // 10. Validate / Allocate Therapist
        // -------------------------------------------------

        String therapistId = resolveAndValidateTherapist(
                request.getTherapistId(),
                therapy,
                request.getSessionDate(),
                request.getStartTime(),
                endTime,
                staged,
                excludeSessionId
        );

        // -------------------------------------------------
        // 11. Validate / Allocate Room
        // -------------------------------------------------

        String roomId = resolveAndValidateRoom(
                request.getRoomId(),
                therapy,
                request.getSessionDate(),
                request.getStartTime(),
                endTime,
                staged,
                excludeSessionId
        );

        // -------------------------------------------------
        // 12. Validate Patient Time Overlap
        // -------------------------------------------------

        validatePatientTimeOverlap(
                therapyPlan.getPatientId(),
                request.getSessionDate(),
                request.getStartTime(),
                endTime,
                staged,
                excludeSessionId
        );

        // -------------------------------------------------
        // 13. Build Validated TherapySessionRequest
        // -------------------------------------------------

        TherapySessionRequest sessionRequest = new TherapySessionRequest();
        sessionRequest.setTherapyPlanId(therapyPlan.getId());
        sessionRequest.setPatientId(therapyPlan.getPatientId());
        sessionRequest.setTherapistId(therapistId);
        sessionRequest.setRoomId(roomId);
        sessionRequest.setTherapyId(therapy.getId());
        sessionRequest.setTherapyName(therapy.getName());
        sessionRequest.setDayNumber(dayNumber);
        sessionRequest.setSequenceOrder(sequenceOrder);
        sessionRequest.setSessionDate(request.getSessionDate());
        sessionRequest.setStartTime(request.getStartTime());
        sessionRequest.setEndTime(endTime);
        sessionRequest.setPlannedDurationMinutes(duration);
        sessionRequest.setStatus(TherapySessionStatus.PLANNED);
        sessionRequest.setNotes(request.getNotes());

        return sessionRequest;
    }

    // =====================================================
    // PLAN ITEM, DAY, SEQUENCE & DUPLICATE HELPERS
    // =====================================================

    private TherapyPlanItem resolvePlanItem(
            TherapyPlan plan,
            SchedulingRequest request,
            Therapy therapy,
            List<TherapySessionResponse> activePlanSessions) {

        List<TherapyPlanItem> items = plan.getTherapies();
        if (items == null || items.isEmpty()) {
            return null;
        }

        if (request.getDayNumber() != null && request.getSequenceOrder() != null) {
            return items.stream()
                    .filter(item -> Objects.equals(item.getTherapyId(), therapy.getId())
                            && Objects.equals(item.getDay(), request.getDayNumber())
                            && Objects.equals(item.getSequenceOrder(), request.getSequenceOrder()))
                    .findFirst()
                    .orElseThrow(() -> new BadRequestException(
                            SchedulingErrorCode.INVALID_SEQUENCE,
                            "Invalid Sequence: " + therapy.getName()
                                    + " (Day " + request.getDayNumber()
                                    + ", Sequence " + request.getSequenceOrder()
                                    + ") does not belong to therapy plan."
                    ));
        }

        if (request.getDayNumber() != null) {
            List<TherapyPlanItem> matchingDayItems = items.stream()
                    .filter(item -> Objects.equals(item.getTherapyId(), therapy.getId())
                            && Objects.equals(item.getDay(), request.getDayNumber()))
                    .sorted(Comparator.comparing(TherapyPlanItem::getSequenceOrder, Comparator.nullsLast(Comparator.naturalOrder())))
                    .toList();

            if (matchingDayItems.isEmpty()) {
                throw new BadRequestException(
                        SchedulingErrorCode.INVALID_SEQUENCE,
                        "Invalid Sequence: " + therapy.getName()
                                + " on Day " + request.getDayNumber()
                                + " does not belong to therapy plan."
                );
            }

            return matchingDayItems.stream()
                    .filter(item -> !isPlanItemScheduled(item, activePlanSessions))
                    .findFirst()
                    .orElse(matchingDayItems.get(0));
        }

        List<TherapyPlanItem> matchingItems = items.stream()
                .filter(item -> Objects.equals(item.getTherapyId(), therapy.getId()))
                .sorted(Comparator
                        .comparing(TherapyPlanItem::getDay, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(TherapyPlanItem::getSequenceOrder, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();

        if (matchingItems.isEmpty()) {
            throw new BadRequestException(
                    SchedulingErrorCode.INVALID_SEQUENCE,
                    "Invalid Sequence: Therapy " + therapy.getName() + " does not belong to therapy plan."
            );
        }

        return matchingItems.stream()
                .filter(item -> !isPlanItemScheduled(item, activePlanSessions))
                .findFirst()
                .orElse(matchingItems.get(0));
    }

    private boolean isPlanItemScheduled(
            TherapyPlanItem item,
            List<TherapySessionResponse> activePlanSessions) {

        return activePlanSessions.stream()
                .anyMatch(s -> Objects.equals(s.getTherapyId(), item.getTherapyId())
                        && Objects.equals(s.getDayNumber(), item.getDay())
                        && Objects.equals(s.getSequenceOrder(), item.getSequenceOrder()));
    }

    private int resolveDayNumber(
            TherapyPlanItem matchedItem,
            SchedulingRequest request,
            TherapyPlan plan) {

        if (matchedItem != null && matchedItem.getDay() != null && matchedItem.getDay() > 0) {
            return matchedItem.getDay();
        }
        if (request.getDayNumber() != null && request.getDayNumber() > 0) {
            return request.getDayNumber();
        }
        if (plan.getStartDate() != null) {
            long days = ChronoUnit.DAYS.between(plan.getStartDate(), request.getSessionDate()) + 1;
            return (int) Math.max(1, days);
        }
        return 1;
    }

    private int resolveSequenceOrder(
            TherapyPlanItem matchedItem,
            SchedulingRequest request,
            int dayNumber,
            List<TherapySessionResponse> activePlanSessions) {

        if (matchedItem != null && matchedItem.getSequenceOrder() != null && matchedItem.getSequenceOrder() > 0) {
            return matchedItem.getSequenceOrder();
        }
        if (request.getSequenceOrder() != null && request.getSequenceOrder() > 0) {
            return request.getSequenceOrder();
        }
        long existingOnDay = activePlanSessions.stream()
                .filter(s -> Objects.equals(s.getDayNumber(), dayNumber))
                .count();
        return (int) existingOnDay + 1;
    }

    private void checkForDuplicateSession(
            Therapy therapy,
            TherapyPlanItem matchedItem,
            int dayNumber,
            int sequenceOrder,
            SchedulingRequest request,
            List<TherapySessionResponse> activePlanSessions) {

        if (matchedItem != null || (request.getDayNumber() != null && request.getSequenceOrder() != null)) {
            boolean planItemAlreadyScheduled = activePlanSessions.stream()
                    .anyMatch(s -> Objects.equals(s.getTherapyId(), therapy.getId())
                            && Objects.equals(s.getDayNumber(), dayNumber)
                            && Objects.equals(s.getSequenceOrder(), sequenceOrder));

            if (planItemAlreadyScheduled) {
                throw new BadRequestException(
                        SchedulingErrorCode.DUPLICATE_SESSION,
                        "Duplicate Session: " + therapy.getName()
                                + " (Day " + dayNumber + ", Sequence " + sequenceOrder
                                + ") is already scheduled for this therapy plan."
                );
            }
        }

        boolean sameSlotDuplicate = activePlanSessions.stream()
                .anyMatch(s -> Objects.equals(s.getTherapyId(), therapy.getId())
                        && Objects.equals(s.getSessionDate(), request.getSessionDate())
                        && Objects.equals(s.getStartTime(), request.getStartTime()));

        if (sameSlotDuplicate) {
            throw new BadRequestException(
                    SchedulingErrorCode.DUPLICATE_SESSION,
                    "Duplicate Session: " + therapy.getName()
                            + " is already scheduled on " + request.getSessionDate()
                            + " at " + request.getStartTime() + "."
            );
        }
    }

    private void validateDaySequenceOrder(
            Therapy therapy,
            int dayNumber,
            int sequenceOrder,
            LocalDate sessionDate,
            LocalTime startTime,
            LocalTime endTime,
            List<TherapySessionResponse> activePlanSessions) {

        LocalDateTime newStart = LocalDateTime.of(sessionDate, startTime);
        LocalDateTime newEnd = normalizeEnd(sessionDate, startTime, endTime);

        for (TherapySessionResponse existing : activePlanSessions) {
            if (!Objects.equals(existing.getDayNumber(), dayNumber)
                    || existing.getSequenceOrder() == null
                    || existing.getSessionDate() == null
                    || existing.getStartTime() == null) {
                continue;
            }

            LocalTime existingEndTime = existing.getEndTime() != null
                    ? existing.getEndTime()
                    : existing.getStartTime();
            LocalDateTime existingStart = LocalDateTime.of(existing.getSessionDate(), existing.getStartTime());
            LocalDateTime existingEnd = normalizeEnd(existing.getSessionDate(), existing.getStartTime(), existingEndTime);

            if (existing.getSequenceOrder() < sequenceOrder) {
                if (existing.getSessionDate().isAfter(sessionDate)
                        || (existing.getSessionDate().equals(sessionDate) && newStart.isBefore(existingEnd))) {
                    throw new BadRequestException(
                            SchedulingErrorCode.INVALID_SEQUENCE,
                            "Invalid Sequence: Day " + dayNumber + " Sequence " + sequenceOrder
                                    + " (" + therapy.getName() + ") must be scheduled after Sequence "
                                    + existing.getSequenceOrder() + " (" + existing.getTherapyName()
                                    + ", ends " + existing.getSessionDate() + " at " + existingEndTime + ")."
                    );
                }
            } else if (existing.getSequenceOrder() > sequenceOrder) {
                if (existing.getSessionDate().isBefore(sessionDate)
                        || (existing.getSessionDate().equals(sessionDate) && newEnd.isAfter(existingStart))) {
                    throw new BadRequestException(
                            SchedulingErrorCode.INVALID_SEQUENCE,
                            "Invalid Sequence: Day " + dayNumber + " Sequence " + sequenceOrder
                                    + " (" + therapy.getName() + ") must be scheduled before Sequence "
                                    + existing.getSequenceOrder() + " (" + existing.getTherapyName()
                                    + ", starts " + existing.getSessionDate() + " at " + existing.getStartTime() + ")."
                    );
                }
            }
        }
    }

    // =====================================================
    // THERAPIST ASSIGNMENT & VALIDATION
    // =====================================================

    private String resolveAndValidateTherapist(
            String requestedTherapistId,
            Therapy therapy,
            LocalDate sessionDate,
            LocalTime startTime,
            LocalTime endTime,
            List<TherapySessionResponse> staged,
            String excludeSessionId) {

        if (requestedTherapistId == null || requestedTherapistId.isBlank()) {
            List<Therapist> allTherapists = therapistRepository.findAll();
            if (allTherapists == null || allTherapists.isEmpty()) {
                allTherapists = therapistRepository.findBySpecializationAndAvailableTrue(therapy.getName());
            }

            List<Therapist> qualifiedTherapists = allTherapists.stream()
                    .filter(t -> isTherapistQualified(t, therapy.getName()))
                    .toList();

            if (qualifiedTherapists.isEmpty()) {
                throw new BadRequestException(
                        SchedulingErrorCode.MISSING_THERAPIST_SPECIALIZATION,
                        "Missing Therapist Specialization: No therapist is qualified for "
                                + therapy.getName()
                                + " (specialization or therapySkills). Please update therapist skills or assign one."
                );
            }

            String lastAvailabilityReason = null;
            List<Therapist> availableQualified = new ArrayList<>();
            for (Therapist t : qualifiedTherapists) {
                String reason = evaluateTherapistAvailabilityFailure(t, sessionDate, startTime, endTime);
                if (reason == null) {
                    availableQualified.add(t);
                } else {
                    lastAvailabilityReason = reason;
                }
            }

            if (availableQualified.isEmpty()) {
                throw new BadRequestException(
                        SchedulingErrorCode.THERAPIST_UNAVAILABLE,
                        lastAvailabilityReason != null
                                ? "Therapist Unavailable: " + lastAvailabilityReason
                                : "Therapist Unavailable: Qualified therapists for "
                                        + therapy.getName()
                                        + " are currently unavailable."
                );
            }

            for (Therapist therapist : availableQualified) {
                List<TherapySessionResponse> therapistSessions = mergeActiveSessions(
                        therapySessionService.getSessionsByTherapist(therapist.getId()),
                        staged.stream()
                                .filter(s -> Objects.equals(s.getTherapistId(), therapist.getId()))
                                .toList(),
                        excludeSessionId
                );

                boolean conflict = therapistSessions.stream()
                        .anyMatch(session -> hasTimeOverlap(session, sessionDate, startTime, endTime));

                if (!conflict) {
                    return therapist.getId();
                }
            }

            throw new BadRequestException(
                    SchedulingErrorCode.THERAPIST_UNAVAILABLE,
                    "Therapist Unavailable: All qualified therapists for "
                            + therapy.getName()
                            + " are already booked on "
                            + sessionDate
                            + " from "
                            + startTime
                            + " to "
                            + endTime
                            + ". Please choose another therapist or time."
            );
        }

        Therapist therapist = therapistRepository.findById(requestedTherapistId)
                .orElseThrow(() -> new BadRequestException(
                        SchedulingErrorCode.THERAPIST_UNAVAILABLE,
                        "Therapist Unavailable: Selected therapist not found with ID: " + requestedTherapistId
                ));

        if (!isTherapistQualified(therapist, therapy.getName())) {
            throw new BadRequestException(
                    SchedulingErrorCode.MISSING_THERAPIST_SPECIALIZATION,
                    "Missing Therapist Specialization: Selected therapist "
                            + therapist.getFullName()
                            + " is not qualified for "
                            + therapy.getName()
                            + " (specialization: "
                            + (therapist.getSpecialization() != null ? therapist.getSpecialization() : "None")
                            + ")."
            );
        }

        String availabilityFailure = evaluateTherapistAvailabilityFailure(therapist, sessionDate, startTime, endTime);
        if (availabilityFailure != null) {
            throw new BadRequestException(
                    SchedulingErrorCode.THERAPIST_UNAVAILABLE,
                    "Therapist Unavailable: " + availabilityFailure
            );
        }

        List<TherapySessionResponse> therapistSessions = mergeActiveSessions(
                therapySessionService.getSessionsByTherapist(requestedTherapistId),
                staged.stream()
                        .filter(s -> Objects.equals(s.getTherapistId(), requestedTherapistId))
                        .toList(),
                excludeSessionId
        );

        Optional<TherapySessionResponse> conflictingSession = therapistSessions.stream()
                .filter(session -> hasTimeOverlap(session, sessionDate, startTime, endTime))
                .findFirst();

        if (conflictingSession.isPresent()) {
            TherapySessionResponse conflict = conflictingSession.get();
            throw new BadRequestException(
                    SchedulingErrorCode.THERAPIST_UNAVAILABLE,
                    "Therapist Unavailable: "
                            + therapist.getFullName()
                            + " is already assigned to "
                            + conflict.getTherapyName()
                            + " on "
                            + conflict.getSessionDate()
                            + " from "
                            + conflict.getStartTime()
                            + " to "
                            + conflict.getEndTime()
                            + ". Please choose another therapist or time."
            );
        }

        return therapist.getId();
    }

    private boolean isTherapistQualified(Therapist therapist, String therapyName) {
        if (therapist == null || therapyName == null || therapyName.isBlank()) {
            return false;
        }

        String target = therapyName.trim();

        if (therapist.getSpecialization() != null) {
            String spec = therapist.getSpecialization().trim();
            if (spec.equalsIgnoreCase(target) || spec.equalsIgnoreCase("Panchakarma")) {
                return true;
            }
        }

        if (therapist.getTherapySkills() != null) {
            for (String skill : therapist.getTherapySkills()) {
                if (skill != null && skill.trim().equalsIgnoreCase(target)) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * Checks Therapist.available, linked User active/approval state, and explicit UserSettings
     * working hours/days (ONLY when UserSettings is configured for the therapist).
     */
    private String evaluateTherapistAvailabilityFailure(
            Therapist therapist,
            LocalDate sessionDate,
            LocalTime startTime,
            LocalTime endTime) {

        if (!therapist.isAvailable()) {
            return therapist.getFullName() + " is currently marked unavailable.";
        }

        String userId = therapist.getUserId();
        if (userId != null && !userId.isBlank() && userRepository != null) {
            Optional<User> linkedUser = userRepository.findById(userId);
            if (linkedUser.isPresent()) {
                User user = linkedUser.get();
                if (!user.isEnabled() || user.getEffectiveVerificationStatus() != VerificationStatus.APPROVED) {
                    return therapist.getFullName() + "'s account is currently inactive or pending approval.";
                }
            }
        }

        if (userId != null && !userId.isBlank() && userSettingsRepository != null) {
            Optional<UserSettings> settingsOpt = userSettingsRepository.findByUserId(userId);
            if (settingsOpt.isPresent()) {
                UserSettings settings = settingsOpt.get();

                List<String> workingDays = settings.getWorkingDays();
                if (workingDays != null && !workingDays.isEmpty()) {
                    String dayName = sessionDate.getDayOfWeek().name();
                    boolean worksOnDay = workingDays.stream()
                            .anyMatch(d -> d != null && d.trim().equalsIgnoreCase(dayName));
                    if (!worksOnDay) {
                        return therapist.getFullName() + " does not work on " + dayName + "s.";
                    }
                }

                String startCfg = settings.getWorkingHoursStart();
                String endCfg = settings.getWorkingHoursEnd();
                if (startCfg != null && !startCfg.isBlank() && endCfg != null && !endCfg.isBlank()) {
                    LocalTime workStart = LocalTime.parse(startCfg.trim());
                    LocalTime workEnd = LocalTime.parse(endCfg.trim());
                    boolean wrapsMidnight = !endTime.isAfter(startTime);
                    boolean outsideWindow = wrapsMidnight
                            ? (workEnd.isAfter(workStart) || startTime.isBefore(workStart) || endTime.isAfter(workEnd))
                            : (startTime.isBefore(workStart) || endTime.isAfter(workEnd));
                    if (outsideWindow) {
                        return therapist.getFullName() + "'s configured working hours are "
                                + workStart + " to " + workEnd + ".";
                    }
                }
            } else {
                log.debug("No UserSettings configured for therapistId={}; skipping working-hours check", therapist.getId());
            }
        }

        return null;
    }

    // =====================================================
    // ROOM ALLOCATION & VALIDATION
    // =====================================================

    private String resolveAndValidateRoom(
            String requestedRoomId,
            Therapy therapy,
            LocalDate sessionDate,
            LocalTime startTime,
            LocalTime endTime,
            List<TherapySessionResponse> staged,
            String excludeSessionId) {

        RoomType requiredRoomType = resolveRequiredRoomType(therapy.getName());

        if (requestedRoomId == null || requestedRoomId.isBlank()) {
            List<Room> availableRooms = roomRepository.findByTypeAndActiveTrue(requiredRoomType);

            for (Room room : availableRooms) {
                if (room.getCapacity() == null || room.getCapacity() <= 0) {
                    continue;
                }

                List<TherapySessionResponse> roomSessions = mergeActiveSessions(
                        therapySessionService.getSessionsByRoom(room.getId()),
                        staged.stream()
                                .filter(s -> Objects.equals(s.getRoomId(), room.getId()))
                                .toList(),
                        excludeSessionId
                );

                long overlappingSessions = roomSessions.stream()
                        .filter(session -> hasTimeOverlap(session, sessionDate, startTime, endTime))
                        .count();

                if (overlappingSessions < room.getCapacity()) {
                    return room.getId();
                }
            }

            throw new BadRequestException(
                    SchedulingErrorCode.ROOM_UNAVAILABLE,
                    "Room Conflict: No "
                            + requiredRoomType
                            + " available for "
                            + therapy.getName()
                            + " on "
                            + sessionDate
                            + " at "
                            + startTime
                            + ". All suitable rooms are occupied or at full capacity."
            );
        }

        Room selectedRoom = roomRepository.findById(requestedRoomId)
                .orElseThrow(() -> new BadRequestException(
                        SchedulingErrorCode.ROOM_UNAVAILABLE,
                        "Room Conflict: Room not found with ID: " + requestedRoomId
                ));

        if (!Boolean.TRUE.equals(selectedRoom.getActive())) {
            throw new BadRequestException(
                    SchedulingErrorCode.ROOM_UNAVAILABLE,
                    "Room Conflict: Selected room " + selectedRoom.getRoomNumber() + " is not active."
            );
        }

        if (selectedRoom.getCapacity() == null || selectedRoom.getCapacity() <= 0) {
            throw new BadRequestException(
                    SchedulingErrorCode.ROOM_UNAVAILABLE,
                    "Room Conflict: Selected room " + selectedRoom.getRoomNumber() + " has invalid capacity."
            );
        }

        if (!isRoomSuitableForTherapy(selectedRoom.getType(), therapy.getName())) {
            throw new BadRequestException(
                    SchedulingErrorCode.ROOM_UNAVAILABLE,
                    "Room Conflict: Room "
                            + selectedRoom.getRoomNumber()
                            + " (" + selectedRoom.getType() + ") is not suitable for "
                            + therapy.getName() + "."
            );
        }

        List<TherapySessionResponse> roomSessions = mergeActiveSessions(
                therapySessionService.getSessionsByRoom(requestedRoomId),
                staged.stream()
                        .filter(s -> Objects.equals(s.getRoomId(), requestedRoomId))
                        .toList(),
                excludeSessionId
        );

        long overlappingSessions = roomSessions.stream()
                .filter(session -> hasTimeOverlap(session, sessionDate, startTime, endTime))
                .count();

        if (overlappingSessions >= selectedRoom.getCapacity()) {
            throw new BadRequestException(
                    SchedulingErrorCode.ROOM_UNAVAILABLE,
                    "Room Conflict: Room "
                            + selectedRoom.getRoomNumber()
                            + " is already at full capacity ("
                            + selectedRoom.getCapacity()
                            + ") on "
                            + sessionDate
                            + " from "
                            + startTime
                            + " to "
                            + endTime
                            + ". Please choose another room or time."
            );
        }

        return selectedRoom.getId();
    }

    private RoomType resolveRequiredRoomType(String therapyName) {
        if (therapyName == null) {
            return RoomType.THERAPY_ROOM;
        }
        return switch (therapyName.trim().toLowerCase()) {
            case "abhyanga", "nasya" -> RoomType.THERAPY_ROOM;
            case "swedana" -> RoomType.STEAM_ROOM;
            case "shirodhara" -> RoomType.SHIRODHARA_ROOM;
            case "vamana", "virechana", "basti", "raktamokshana" -> RoomType.PANCHAKARMA_ROOM;
            default -> RoomType.THERAPY_ROOM;
        };
    }

    private boolean isRoomSuitableForTherapy(RoomType roomType, String therapyName) {
        if (roomType == null) {
            return true;
        }
        if (roomType == RoomType.CONSULTATION_ROOM || roomType == RoomType.RECOVERY_ROOM) {
            return false;
        }
        return roomType == resolveRequiredRoomType(therapyName);
    }

    // =====================================================
    // PATIENT OVERLAP VALIDATION
    // =====================================================

    private void validatePatientTimeOverlap(
            String patientId,
            LocalDate sessionDate,
            LocalTime startTime,
            LocalTime endTime,
            List<TherapySessionResponse> staged,
            String excludeSessionId) {

        List<TherapySessionResponse> patientSessions = mergeActiveSessions(
                therapySessionService.getSessionsByPatient(patientId),
                staged.stream()
                        .filter(s -> Objects.equals(s.getPatientId(), patientId))
                        .toList(),
                excludeSessionId
        );

        Optional<TherapySessionResponse> conflictingSession = patientSessions.stream()
                .filter(session -> hasTimeOverlap(session, sessionDate, startTime, endTime))
                .findFirst();

        if (conflictingSession.isPresent()) {
            TherapySessionResponse conflict = conflictingSession.get();
            throw new BadRequestException(
                    SchedulingErrorCode.PATIENT_TIME_CONFLICT,
                    "Patient Time Conflict: The patient already has "
                            + conflict.getTherapyName()
                            + " scheduled on "
                            + conflict.getSessionDate()
                            + " from "
                            + conflict.getStartTime()
                            + " to "
                            + conflict.getEndTime()
                            + ". Please choose a different time."
            );
        }
    }

    // =====================================================
    // CLINICAL DEPENDENCY VALIDATION
    // =====================================================

    private void validateTherapyDependencies(
            String therapyId,
            String therapyName,
            LocalDate sessionDate,
            LocalTime startTime,
            List<TherapySessionResponse> activePlanSessions) {

        List<TherapyDependency> directRules = safeList(
                therapyDependencyRepository.findByTherapyId(therapyId)
        );
        List<TherapyDependency> reverseRules = safeList(
                therapyDependencyRepository.findByRelatedTherapyId(therapyId)
        );

        // 1. Evaluate direct rules where therapyId == current therapy
        for (TherapyDependency dependency : directRules) {
            if (!isEnforceableDependencyRule(dependency)) {
                continue;
            }

            String relatedTherapyId = dependency.getRelatedTherapyId();
            if (relatedTherapyId == null) {
                continue;
            }

            String relatedTherapyName = lookupTherapyName(relatedTherapyId);
            TherapyDependency.DependencyType type = dependency.getDependencyType();

            if (type == TherapyDependency.DependencyType.BEFORE) {
                // Legacy rule preservation (e.g. Vamana BEFORE Swedana with description "Vamana requires Swedana before it"):
                // Checks that relatedTherapyId is scheduled earlier on the same day.
                if (dependency.getApprovalStatus() == null) {
                    boolean foundBefore = activePlanSessions.stream()
                            .anyMatch(s -> relatedTherapyId.equals(s.getTherapyId())
                                    && s.getSessionDate() != null
                                    && s.getStartTime() != null
                                    && s.getSessionDate().equals(sessionDate)
                                    && s.getStartTime().isBefore(startTime));
                    if (!foundBefore) {
                        throw new BadRequestException(
                                SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION,
                                "Clinical Dependency Violation: " + therapyName
                                        + " requires " + relatedTherapyName
                                        + " to be scheduled earlier on the same day."
                        );
                    }
                } else {
                    // Approved rule: therapyId BEFORE relatedTherapyId => therapyId must NOT be scheduled after relatedTherapyId
                    boolean relatedExistsBeforeOrSameConflict = activePlanSessions.stream()
                            .anyMatch(s -> {
                                if (!relatedTherapyId.equals(s.getTherapyId())
                                        || s.getSessionDate() == null
                                        || s.getStartTime() == null) {
                                    return false;
                                }
                                if (Boolean.TRUE.equals(dependency.getSameDayOnly()) && !s.getSessionDate().equals(sessionDate)) {
                                    return false;
                                }
                                if (s.getSessionDate().isBefore(sessionDate)) {
                                    return true;
                                }
                                return s.getSessionDate().equals(sessionDate) && !startTime.isBefore(s.getStartTime());
                            });
                    if (relatedExistsBeforeOrSameConflict) {
                        throw new BadRequestException(
                                SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION,
                                "Clinical Dependency Violation: " + therapyName
                                        + " must be scheduled before " + relatedTherapyName + "."
                        );
                    }
                }
            }

            if (type == TherapyDependency.DependencyType.AFTER) {
                boolean prerequisiteFoundBefore = activePlanSessions.stream()
                        .anyMatch(s -> {
                            if (!relatedTherapyId.equals(s.getTherapyId())
                                    || s.getSessionDate() == null
                                    || s.getStartTime() == null) {
                                return false;
                            }
                            if (Boolean.TRUE.equals(dependency.getSameDayOnly())) {
                                return s.getSessionDate().equals(sessionDate)
                                        && s.getStartTime().isBefore(startTime);
                            }
                            if (s.getSessionDate().isBefore(sessionDate)) {
                                return true;
                            }
                            return s.getSessionDate().equals(sessionDate)
                                    && s.getStartTime().isBefore(startTime);
                        });

                if (!prerequisiteFoundBefore) {
                    throw new BadRequestException(
                            SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION,
                            "Clinical Dependency Violation: " + therapyName
                                    + " must be scheduled after " + relatedTherapyName + "."
                    );
                }
            }

            if (type == TherapyDependency.DependencyType.REQUIRES) {
                boolean requiredTherapyFound = activePlanSessions.stream()
                        .anyMatch(s -> {
                            if (!relatedTherapyId.equals(s.getTherapyId())
                                    || s.getSessionDate() == null
                                    || s.getStartTime() == null) {
                                return false;
                            }
                            if (Boolean.TRUE.equals(dependency.getSameDayOnly())) {
                                return s.getSessionDate().equals(sessionDate)
                                        && s.getStartTime().isBefore(startTime);
                            }
                            if (s.getSessionDate().isBefore(sessionDate)) {
                                return true;
                            }
                            if (s.getSessionDate().isAfter(sessionDate)) {
                                return false;
                            }
                            return s.getStartTime().isBefore(startTime);
                        });

                if (!requiredTherapyFound) {
                    throw new BadRequestException(
                            SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION,
                            "Clinical Dependency Violation: " + therapyName
                                    + " requires " + relatedTherapyName
                                    + " to be scheduled before it."
                    );
                }
            }

            if (type == TherapyDependency.DependencyType.CONFLICTS) {
                boolean sameDayOnly = dependency.getSameDayOnly() == null || Boolean.TRUE.equals(dependency.getSameDayOnly());
                boolean conflictFound = activePlanSessions.stream()
                        .anyMatch(s -> relatedTherapyId.equals(s.getTherapyId())
                                && (!sameDayOnly || Objects.equals(s.getSessionDate(), sessionDate)));
                if (conflictFound) {
                    throw new BadRequestException(
                            SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION,
                            "Clinical Dependency Violation: " + therapyName
                                    + " conflicts with " + relatedTherapyName
                                    + (sameDayOnly ? " on the same day." : " within the same therapy plan.")
                    );
                }
            }

            if (type == TherapyDependency.DependencyType.MIN_GAP) {
                validateMinGapRule(dependency, therapyName, relatedTherapyId, relatedTherapyName, sessionDate, startTime, activePlanSessions);
            }
        }

        // 2. Evaluate symmetric reverse rules where relatedTherapyId == current therapy
        for (TherapyDependency reverseRule : reverseRules) {
            if (!isEnforceableDependencyRule(reverseRule)
                    || reverseRule.getApprovalStatus() != TherapyDependency.ApprovalStatus.APPROVED) {
                continue;
            }
            String otherTherapyId = reverseRule.getTherapyId();
            if (otherTherapyId == null) {
                continue;
            }
            String otherTherapyName = lookupTherapyName(otherTherapyId);

            if (reverseRule.getDependencyType() == TherapyDependency.DependencyType.CONFLICTS) {
                boolean sameDayOnly = reverseRule.getSameDayOnly() == null || Boolean.TRUE.equals(reverseRule.getSameDayOnly());
                boolean conflictFound = activePlanSessions.stream()
                        .anyMatch(s -> otherTherapyId.equals(s.getTherapyId())
                                && (!sameDayOnly || Objects.equals(s.getSessionDate(), sessionDate)));
                if (conflictFound) {
                    throw new BadRequestException(
                            SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION,
                            "Clinical Dependency Violation: " + therapyName
                                    + " conflicts with " + otherTherapyName
                                    + (sameDayOnly ? " on the same day." : " within the same therapy plan.")
                    );
                }
            }

            if (reverseRule.getDependencyType() == TherapyDependency.DependencyType.BEFORE) {
                // Approved rule: otherTherapyId BEFORE current therapy => otherTherapyId must be scheduled earlier
                boolean otherFoundEarlier = activePlanSessions.stream()
                        .anyMatch(s -> {
                            if (!otherTherapyId.equals(s.getTherapyId())
                                    || s.getSessionDate() == null
                                    || s.getStartTime() == null) {
                                return false;
                            }
                            if (Boolean.TRUE.equals(reverseRule.getSameDayOnly())) {
                                return s.getSessionDate().equals(sessionDate) && s.getStartTime().isBefore(startTime);
                            }
                            if (s.getSessionDate().isBefore(sessionDate)) {
                                return true;
                            }
                            return s.getSessionDate().equals(sessionDate) && s.getStartTime().isBefore(startTime);
                        });
                if (!otherFoundEarlier) {
                    throw new BadRequestException(
                            SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION,
                            "Clinical Dependency Violation: " + otherTherapyName
                                    + " must be scheduled before " + therapyName + "."
                    );
                }
            }
        }
    }

    private void validateMinGapRule(
            TherapyDependency dependency,
            String therapyName,
            String relatedTherapyId,
            String relatedTherapyName,
            LocalDate sessionDate,
            LocalTime startTime,
            List<TherapySessionResponse> activePlanSessions) {

        int minimumGapMinutes = dependency.getMinimumGapMinutes() != null ? dependency.getMinimumGapMinutes() : 0;
        int minimumGapDays = dependency.getMinimumGapDays() != null ? dependency.getMinimumGapDays() : 0;

        Optional<TherapySessionResponse> latestRelatedSession = activePlanSessions.stream()
                .filter(s -> relatedTherapyId.equals(s.getTherapyId()))
                .filter(s -> s.getSessionDate() != null && s.getEndTime() != null)
                .filter(s -> !s.getSessionDate().isAfter(sessionDate))
                .max(Comparator
                        .comparing(TherapySessionResponse::getSessionDate)
                        .thenComparing(TherapySessionResponse::getEndTime));

        if (latestRelatedSession.isEmpty()) {
            // Preserve legacy behavior for unmigrated MIN_GAP rules; approved rules with MIN_GAP do not force
            // unrelated therapies unless a separate REQUIRES rule exists.
            if (dependency.getApprovalStatus() == null) {
                throw new BadRequestException(
                        SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION,
                        "Clinical Dependency Violation: " + therapyName
                                + " must be scheduled at least "
                                + minimumGapMinutes
                                + " minutes after "
                                + relatedTherapyName
                                + " ends."
                );
            }
            return;
        }

        TherapySessionResponse prerequisite = latestRelatedSession.get();

        if (minimumGapDays > 0) {
            long daysBetween = ChronoUnit.DAYS.between(prerequisite.getSessionDate(), sessionDate);
            if (daysBetween < minimumGapDays) {
                throw new BadRequestException(
                        SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION,
                        "Clinical Dependency Violation: " + therapyName
                                + " requires a minimum gap of " + minimumGapDays
                                + " day(s) after " + relatedTherapyName
                                + " (scheduled on " + prerequisite.getSessionDate() + ")."
                );
            }
        }

        if (minimumGapMinutes > 0 && prerequisite.getSessionDate().equals(sessionDate)) {
            LocalTime earliestAllowedStart = prerequisite.getEndTime().plusMinutes(minimumGapMinutes);
            if (earliestAllowedStart.isAfter(startTime)) {
                throw new BadRequestException(
                        SchedulingErrorCode.CLINICAL_DEPENDENCY_VIOLATION,
                        "Clinical Dependency Violation: " + therapyName
                                + " must be scheduled at least "
                                + minimumGapMinutes
                                + " minutes after "
                                + relatedTherapyName
                                + " ends (ends at " + prerequisite.getEndTime() + ")."
                );
            }
        }
    }

    /**
     * Unapproved or rejected rules MUST NOT block scheduling.
     * Legacy rules (approvalStatus == null) preserve existing REQUIRES/BEFORE/MIN_GAP behavior
     * without silently promoting unreviewed legacy CONFLICTS/AFTER rules to doctor-approved.
     */
    private boolean isEnforceableDependencyRule(TherapyDependency dependency) {
        if (dependency == null || !Boolean.TRUE.equals(dependency.getActive()) || dependency.getDependencyType() == null) {
            return false;
        }
        if (dependency.getApprovalStatus() == TherapyDependency.ApprovalStatus.APPROVED) {
            return true;
        }
        if (dependency.getApprovalStatus() == TherapyDependency.ApprovalStatus.PENDING_APPROVAL
                || dependency.getApprovalStatus() == TherapyDependency.ApprovalStatus.REJECTED) {
            return false;
        }
        return dependency.getDependencyType() == TherapyDependency.DependencyType.REQUIRES
                || dependency.getDependencyType() == TherapyDependency.DependencyType.BEFORE
                || dependency.getDependencyType() == TherapyDependency.DependencyType.MIN_GAP;
    }

    private String lookupTherapyName(String therapyId) {
        return therapyRepository.findById(therapyId)
                .map(Therapy::getName)
                .orElse("the prerequisite therapy");
    }

    // =====================================================
    // SHARED SESSION & OVERLAP UTILITIES
    // =====================================================

    private List<TherapySessionResponse> mergeActiveSessions(
            List<TherapySessionResponse> dbSessions,
            List<TherapySessionResponse> stagedSessions,
            String excludeSessionId) {

        List<TherapySessionResponse> merged = new ArrayList<>();
        if (dbSessions != null) {
            for (TherapySessionResponse s : dbSessions) {
                if (isActiveSession(s)
                        && (excludeSessionId == null || !Objects.equals(excludeSessionId, s.getId()))) {
                    merged.add(s);
                }
            }
        }
        if (stagedSessions != null) {
            for (TherapySessionResponse s : stagedSessions) {
                if (isActiveSession(s)
                        && (excludeSessionId == null || !Objects.equals(excludeSessionId, s.getId()))) {
                    merged.add(s);
                }
            }
        }
        return merged;
    }

    private boolean isActiveSession(TherapySessionResponse session) {
        return session != null
                && session.getStatus() != TherapySessionStatus.CANCELLED
                && session.getStatus() != TherapySessionStatus.SKIPPED;
    }

    private boolean hasTimeOverlap(
            TherapySessionResponse existing,
            LocalDate newDate,
            LocalTime newStartTime,
            LocalTime newEndTime) {

        if (existing.getSessionDate() == null
                || existing.getStartTime() == null
                || existing.getEndTime() == null) {
            return false;
        }

        LocalDateTime existingStart = LocalDateTime.of(existing.getSessionDate(), existing.getStartTime());
        LocalDateTime existingEnd = normalizeEnd(existing.getSessionDate(), existing.getStartTime(), existing.getEndTime());

        LocalDateTime newStart = LocalDateTime.of(newDate, newStartTime);
        LocalDateTime newEnd = normalizeEnd(newDate, newStartTime, newEndTime);

        return existingStart.isBefore(newEnd) && existingEnd.isAfter(newStart);
    }

    private LocalDateTime normalizeEnd(LocalDate date, LocalTime start, LocalTime end) {
        LocalDateTime endDt = LocalDateTime.of(date, end);
        LocalDateTime startDt = LocalDateTime.of(date, start);
        if (!endDt.isAfter(startDt)) {
            return endDt.plusDays(1);
        }
        return endDt;
    }

    private <T> List<T> safeList(List<T> input) {
        return input != null ? input : Collections.emptyList();
    }
}
