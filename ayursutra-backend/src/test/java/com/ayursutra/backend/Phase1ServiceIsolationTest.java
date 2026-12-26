package com.ayursutra.backend;

import com.ayursutra.constant.Role;
import com.ayursutra.constant.TherapySessionStatus;
import com.ayursutra.dto.request.TherapistRequest;
import com.ayursutra.dto.request.TherapyPlanRequest;
import com.ayursutra.dto.request.UpdatePatientRequest;
import com.ayursutra.dto.response.PatientResponse;
import com.ayursutra.dto.response.TherapistResponse;
import com.ayursutra.dto.response.TherapyPlanResponse;
import com.ayursutra.dto.response.TherapySessionResponse;
import com.ayursutra.entity.Doctor;
import com.ayursutra.entity.Patient;
import com.ayursutra.entity.PrescribedMedicineItem;
import com.ayursutra.entity.Therapist;
import com.ayursutra.entity.TherapyPlan;
import com.ayursutra.entity.TherapyPlanItem;
import com.ayursutra.entity.TherapySession;
import com.ayursutra.entity.User;
import com.ayursutra.mapper.PatientMapper;
import com.ayursutra.mapper.TherapistMapper;
import com.ayursutra.mapper.TherapyPlanMapper;
import com.ayursutra.mapper.TherapySessionMapper;
import com.ayursutra.repository.DoctorRepository;
import com.ayursutra.repository.PatientRepository;
import com.ayursutra.repository.TherapistRepository;
import com.ayursutra.repository.TherapyPlanRepository;
import com.ayursutra.repository.TherapySessionRepository;
import com.ayursutra.repository.UserRepository;
import com.ayursutra.security.UserPrincipal;
import com.ayursutra.service.NotificationService;
import com.ayursutra.service.impl.PatientServiceImpl;
import com.ayursutra.service.impl.TherapistServiceImpl;
import com.ayursutra.service.impl.TherapyPlanServiceImpl;
import com.ayursutra.service.impl.TherapySessionServiceImpl;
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

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class Phase1ServiceIsolationTest {

    @Mock
    private TherapySessionRepository therapySessionRepository;
    @Mock
    private TherapyPlanRepository therapyPlanRepository;
    @Mock
    private NotificationService notificationService;
    @Mock
    private PatientRepository patientRepository;
    @Mock
    private DoctorRepository doctorRepository;
    @Mock
    private TherapistRepository therapistRepository;
    @Mock
    private UserRepository userRepository;

    private TherapySessionMapper therapySessionMapper;
    private PatientMapper patientMapper;
    private TherapistMapper therapistMapper;
    private TherapyPlanMapper therapyPlanMapper;

    private TherapySessionServiceImpl therapySessionService;
    private PatientServiceImpl patientService;
    private TherapistServiceImpl therapistService;
    private TherapyPlanServiceImpl therapyPlanService;

    @BeforeEach
    void setUp() {
        therapySessionMapper = new TherapySessionMapper();
        patientMapper = new PatientMapper();
        therapistMapper = new TherapistMapper();
        therapyPlanMapper = new TherapyPlanMapper();

        therapySessionService = new TherapySessionServiceImpl(
                therapySessionRepository,
                therapySessionMapper,
                therapyPlanRepository,
                notificationService,
                patientRepository,
                therapistRepository
        );

        patientService = new PatientServiceImpl(
                patientRepository,
                patientMapper,
                userRepository,
                notificationService
        );

        therapistService = new TherapistServiceImpl(
                therapistRepository,
                therapistMapper,
                therapySessionRepository,
                patientRepository,
                userRepository
        );

        therapyPlanService = new TherapyPlanServiceImpl(
                therapyPlanRepository,
                therapyPlanMapper,
                patientRepository,
                doctorRepository,
                therapySessionRepository
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void authenticateAs(String userId, String email, Role role) {
        User user = new User();
        user.setId(userId);
        user.setEmail(email);
        user.setRole(role);
        user.setEnabled(true);

        UserPrincipal principal = new UserPrincipal(user);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities())
        );
    }

    @Test
    @DisplayName("Therapist can access own sessions via getSessionsByTherapist but is denied another therapist's sessions")
    void getSessionsByTherapist_TherapistIsolation() {
        authenticateAs("user-ther-1", "ther1@ayursutra.com", Role.THERAPIST);

        Therapist ownTherapist = new Therapist();
        ownTherapist.setId("ther-1");
        ownTherapist.setUserId("user-ther-1");

        TherapySession ownSession = new TherapySession();
        ownSession.setId("sess-1");
        ownSession.setTherapistId("ther-1");
        ownSession.setStatus(TherapySessionStatus.SCHEDULED);

        when(therapistRepository.findByUserId("user-ther-1")).thenReturn(Optional.of(ownTherapist));
        when(therapySessionRepository.findByTherapistId("ther-1")).thenReturn(List.of(ownSession));

        List<TherapySessionResponse> ownResults = therapySessionService.getSessionsByTherapist("ther-1");
        assertEquals(1, ownResults.size());
        assertEquals("sess-1", ownResults.get(0).getId());

        assertThrows(AccessDeniedException.class,
                () -> therapySessionService.getSessionsByTherapist("ther-other"));
        verify(therapySessionRepository, never()).findByTherapistId("ther-other");
    }

    @Test
    @DisplayName("Patient is denied getSessionsByTherapist, getSessionsByDate, and getAllSessions")
    void patientBlockedFromStaffSessionQueries() {
        authenticateAs("user-pat-1", "pat1@ayursutra.com", Role.PATIENT);

        assertThrows(AccessDeniedException.class,
                () -> therapySessionService.getSessionsByTherapist("ther-1"));
        assertThrows(AccessDeniedException.class,
                () -> therapySessionService.getSessionsByDate("2026-12-05"));
        assertThrows(AccessDeniedException.class,
                () -> therapySessionService.getAllSessions());
    }

    @Test
    @DisplayName("getSessionsByPlanAndDay enforces patient ownership and denies non-existent or foreign plans")
    void getSessionsByPlanAndDay_EnforcesPatientOwnership() {
        authenticateAs("user-pat-1", "pat1@ayursutra.com", Role.PATIENT);

        Patient ownPatient = new Patient();
        ownPatient.setId("pat-1");
        ownPatient.setUserId("user-pat-1");

        TherapyPlan ownPlan = new TherapyPlan();
        ownPlan.setId("plan-own");
        ownPlan.setPatientId("pat-1");

        TherapyPlan otherPlan = new TherapyPlan();
        otherPlan.setId("plan-other");
        otherPlan.setPatientId("pat-2");

        TherapySession ownDaySession = new TherapySession();
        ownDaySession.setId("sess-own-day1");
        ownDaySession.setTherapyPlanId("plan-own");
        ownDaySession.setPatientId("pat-1");
        ownDaySession.setDayNumber(1);
        ownDaySession.setSessionDate(LocalDate.of(2026, 12, 5));
        ownDaySession.setStartTime(LocalTime.of(9, 0));
        ownDaySession.setEndTime(LocalTime.of(10, 0));
        ownDaySession.setStatus(TherapySessionStatus.SCHEDULED);

        when(patientRepository.findByUserId("user-pat-1")).thenReturn(Optional.of(ownPatient));
        when(therapyPlanRepository.findById("plan-own")).thenReturn(Optional.of(ownPlan));
        when(therapyPlanRepository.findById("plan-other")).thenReturn(Optional.of(otherPlan));
        when(therapyPlanRepository.findById("plan-missing")).thenReturn(Optional.empty());
        when(therapySessionRepository.findByTherapyPlanIdAndDayNumber("plan-own", 1))
                .thenReturn(List.of(ownDaySession));

        List<TherapySessionResponse> ownResult = therapySessionService.getSessionsByPlanAndDay("plan-own", 1);
        assertEquals(1, ownResult.size());

        assertThrows(AccessDeniedException.class,
                () -> therapySessionService.getSessionsByPlanAndDay("plan-other", 1));
        assertThrows(AccessDeniedException.class,
                () -> therapySessionService.getSessionsByPlanAndDay("plan-missing", 1));
    }

    @Test
    @DisplayName("PatientServiceImpl.getPatientById handles null userId safely and throws AccessDeniedException (403)")
    void getPatientById_NullSafeAndThrowsAccessDenied() {
        authenticateAs("user-pat-1", "pat1@ayursutra.com", Role.PATIENT);

        Patient unlinkedPatient = new Patient();
        unlinkedPatient.setId("pat-unlinked");
        unlinkedPatient.setUserId(null);

        Patient otherPatient = new Patient();
        otherPatient.setId("pat-other");
        otherPatient.setUserId("user-pat-2");

        Patient ownPatient = new Patient();
        ownPatient.setId("pat-own");
        ownPatient.setUserId("user-pat-1");
        ownPatient.setFullName("Own Patient");

        when(patientRepository.findById("pat-unlinked")).thenReturn(Optional.of(unlinkedPatient));
        when(patientRepository.findById("pat-other")).thenReturn(Optional.of(otherPatient));
        when(patientRepository.findById("pat-own")).thenReturn(Optional.of(ownPatient));

        assertThrows(AccessDeniedException.class, () -> patientService.getPatientById("pat-unlinked"));
        assertThrows(AccessDeniedException.class, () -> patientService.getPatientById("pat-other"));

        PatientResponse res = patientService.getPatientById("pat-own");
        assertEquals("Own Patient", res.getFullName());
    }

    @Test
    @DisplayName("Email matching does NOT hijack or overwrite an already-linked or unlinked Patient record")
    void getMyProfileAndUpdateMyProfile_NeverAutoLinksByEmail() {
        authenticateAs("user-attacker", "victim@ayursutra.com", Role.PATIENT);

        User attackerUser = new User();
        attackerUser.setId("user-attacker");
        attackerUser.setEmail("victim@ayursutra.com");
        attackerUser.setRole(Role.PATIENT);

        Patient victimPatient = new Patient();
        victimPatient.setId("pat-victim");
        victimPatient.setUserId("user-victim-original");
        victimPatient.setEmail("victim@ayursutra.com");

        when(userRepository.findById("user-attacker")).thenReturn(Optional.of(attackerUser));
        when(patientRepository.findByUserId("user-attacker")).thenReturn(Optional.empty());
        when(patientRepository.findByEmail("victim@ayursutra.com")).thenReturn(Optional.of(victimPatient));

        assertThrows(AccessDeniedException.class, () -> patientService.getMyProfile());
        assertThrows(AccessDeniedException.class, () -> patientService.updateMyProfile(new UpdatePatientRequest()));

        assertEquals("user-victim-original", victimPatient.getUserId());
        verify(patientRepository, never()).save(any(Patient.class));
    }

    @Test
    @DisplayName("TherapistServiceImpl.updateTherapist blocks other therapists and prevents userId reassignment")
    void updateTherapist_BlocksForeignTherapistAndPreservesUserId() {
        authenticateAs("user-ther-1", "ther1@ayursutra.com", Role.THERAPIST);

        Therapist otherTherapist = new Therapist();
        otherTherapist.setId("ther-other");
        otherTherapist.setUserId(null);

        Therapist ownTherapist = new Therapist();
        ownTherapist.setId("ther-1");
        ownTherapist.setUserId("user-ther-1");
        ownTherapist.setFullName("Old Name");

        TherapistRequest req = new TherapistRequest();
        req.setUserId("hijacked-user-id");
        req.setFullName("Updated Name");
        req.setEmail("ther1@ayursutra.com");
        req.setPhone("9999999999");
        req.setSpecialization("Abhyanga");
        req.setQualification("BAMS");
        req.setExperienceYears(5);
        req.setTherapistType("Panchakarma");
        req.setAvailable(true);

        when(therapistRepository.findById("ther-other")).thenReturn(Optional.of(otherTherapist));
        when(therapistRepository.findById("ther-1")).thenReturn(Optional.of(ownTherapist));
        when(therapistRepository.save(any(Therapist.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThrows(AccessDeniedException.class, () -> therapistService.updateTherapist("ther-other", req));

        TherapistResponse updated = therapistService.updateTherapist("ther-1", req);
        assertEquals("user-ther-1", updated.getUserId());
        assertEquals("Updated Name", updated.getFullName());
    }

    @Test
    @DisplayName("Creating a second TherapyPlan creates an independent PLANNED plan without touching an existing COMPLETED plan or auto-scheduling sessions")
    void createPlan_AddsIndependentPlannedPlanWithoutModifyingCompletedPlanOrSchedulingSessions() {
        authenticateAs("user-doc-1", "doc1@ayursutra.com", Role.DOCTOR);

        Patient patient = new Patient();
        patient.setId("pat-1");

        Doctor doctor = new Doctor();
        doctor.setId("doc-1");
        doctor.setUserId("user-doc-1");

        TherapyPlan septPlan = new TherapyPlan();
        septPlan.setId("plan-sept");
        septPlan.setPatientId("pat-1");
        septPlan.setDoctorId("doc-1");
        septPlan.setPlanName("September Plan");
        septPlan.setStatus("COMPLETED");

        TherapySession completedSession = new TherapySession();
        completedSession.setId("sess-sept-1");
        completedSession.setTherapyPlanId("plan-sept");
        completedSession.setStatus(TherapySessionStatus.COMPLETED);

        TherapyPlanRequest request = new TherapyPlanRequest();
        request.setPatientId("pat-1");
        request.setDoctorId("doc-1");
        request.setPlanName("December Panchakarma Protocol");
        request.setDiagnosis("Vata Vyadhi");
        request.setStartDate(LocalDate.of(2026, 12, 10));
        request.setEndDate(LocalDate.of(2026, 12, 14));
        request.setStatus("COMPLETED");
        request.setSessionFrequency("ALTERNATE_DAYS");
        request.setChiefComplaints("Lower back stiffness");
        request.setTreatmentObjectives("Reduce pain and improve mobility");
        request.setClinicalNotes("Monitor response after day 2");
        request.setAyurvedicAssessment("Vata-Kapha aggravation");
        request.setDietaryRecommendations("Warm light meals");
        request.setLifestyleRecommendations("Gentle stretching and early rest");
        request.setTargetedBodyRegions(List.of("Lower Back"));
        request.setTargetedMarmaPoints(List.of("Katikataruna"));
        request.setTherapies(List.of(new TherapyPlanItem(1, "th-1", "Abhyanga", 45, 1)));
        request.setPrescribedMedicines(List.of(
                new PrescribedMedicineItem("Dashamoola Kwath", "Decoction", "30 ml", "Before food", 7, "With warm water")
        ));

        when(patientRepository.findById("pat-1")).thenReturn(Optional.of(patient));
        when(doctorRepository.findByUserId("user-doc-1")).thenReturn(Optional.of(doctor));
        when(therapyPlanRepository.save(any(TherapyPlan.class))).thenAnswer(inv -> {
            TherapyPlan p = inv.getArgument(0);
            assertNull(p.getId(), "CREATE mode must always clear entity ID before insert");
            p.setId("plan-new-2");
            return p;
        });
        when(therapyPlanRepository.findById("plan-sept")).thenReturn(Optional.of(septPlan));
        when(therapySessionRepository.findByTherapyPlanId("plan-sept")).thenReturn(List.of(completedSession));

        TherapyPlanResponse created = therapyPlanService.createPlan(request);

        assertEquals("plan-new-2", created.getId());
        assertEquals("PLANNED", created.getStatus());
        assertEquals("December Panchakarma Protocol", created.getPlanName());
        assertEquals("ALTERNATE_DAYS", created.getSessionFrequency());
        assertEquals("Lower back stiffness", created.getChiefComplaints());
        assertEquals(1, created.getPrescribedMedicines().size());
        verify(therapySessionRepository, never()).save(any(TherapySession.class));

        TherapyPlanResponse existingSept = therapyPlanService.getPlanById("plan-sept");
        assertEquals("COMPLETED", existingSept.getStatus());
        assertEquals("September Plan", existingSept.getPlanName());
    }

    @Test
    @DisplayName("ROLE_DOCTOR cannot create a TherapyPlan under another doctor's doctorId")
    void createPlan_DoctorCannotSpoofAnotherDoctorId() {
        authenticateAs("user-doc-1", "doc1@ayursutra.com", Role.DOCTOR);

        Patient patient = new Patient();
        patient.setId("pat-1");

        Doctor doctor = new Doctor();
        doctor.setId("doc-1");
        doctor.setUserId("user-doc-1");

        TherapyPlanRequest request = new TherapyPlanRequest();
        request.setPatientId("pat-1");
        request.setDoctorId("doc-other");
        request.setPlanName("Unauthorized Plan");
        request.setStartDate(LocalDate.of(2026, 12, 10));
        request.setEndDate(LocalDate.of(2026, 12, 12));
        request.setTherapies(List.of(new TherapyPlanItem(1, "th-1", "Abhyanga", 45, 1)));

        when(patientRepository.findById("pat-1")).thenReturn(Optional.of(patient));
        when(doctorRepository.findByUserId("user-doc-1")).thenReturn(Optional.of(doctor));

        assertThrows(AccessDeniedException.class, () -> therapyPlanService.createPlan(request));
        verify(therapyPlanRepository, never()).save(any(TherapyPlan.class));
    }
}
