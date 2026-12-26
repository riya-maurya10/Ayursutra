package com.ayursutra.backend;

import com.ayursutra.constant.AuditAction;
import com.ayursutra.constant.InvitationStatus;
import com.ayursutra.constant.Role;
import com.ayursutra.constant.VerificationStatus;
import com.ayursutra.dto.request.CreateStaffInvitationRequest;
import com.ayursutra.dto.request.StaffRegistrationRequest;
import com.ayursutra.dto.response.StaffInvitationResponse;
import com.ayursutra.dto.response.StaffVerificationApplicationResponse;
import com.ayursutra.entity.Doctor;
import com.ayursutra.entity.Receptionist;
import com.ayursutra.entity.StaffInvitation;
import com.ayursutra.entity.Therapist;
import com.ayursutra.entity.User;
import com.ayursutra.exception.BadRequestException;
import com.ayursutra.exception.EmailDeliveryException;
import com.ayursutra.repository.DoctorRepository;
import com.ayursutra.repository.ReceptionistRepository;
import com.ayursutra.repository.StaffInvitationRepository;
import com.ayursutra.repository.TherapistRepository;
import com.ayursutra.repository.UserRepository;
import com.ayursutra.service.AuditService;
import com.ayursutra.service.EmailService;
import com.ayursutra.service.NotificationService;
import com.ayursutra.service.impl.StaffInvitationServiceImpl;
import com.ayursutra.service.impl.StaffVerificationServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class StaffInvitationLifecycleTest {

    @Mock
    private StaffInvitationRepository staffInvitationRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private DoctorRepository doctorRepository;
    @Mock
    private TherapistRepository therapistRepository;
    @Mock
    private ReceptionistRepository receptionistRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private AuditService auditService;
    @Mock
    private NotificationService notificationService;
    @Mock
    private EmailService emailService;

    private StaffInvitationServiceImpl invitationService;
    private StaffVerificationServiceImpl verificationService;

    @BeforeEach
    void setUp() {
        invitationService = new StaffInvitationServiceImpl(
                staffInvitationRepository,
                userRepository,
                doctorRepository,
                therapistRepository,
                receptionistRepository,
                passwordEncoder,
                auditService,
                notificationService,
                emailService
        );
        verificationService = new StaffVerificationServiceImpl(
                userRepository,
                doctorRepository,
                therapistRepository,
                receptionistRepository,
                staffInvitationRepository,
                auditService,
                notificationService
        );
    }

    @Test
    @DisplayName("Full invitation -> registration -> approval lifecycle persists ACCEPTED invitation and APPROVED therapist")
    void fullLifecycle_PersistsAcceptedInvitationAfterApproval() {
        CreateStaffInvitationRequest createReq = new CreateStaffInvitationRequest();
        createReq.setEmail("raman.therapist@example.com");
        createReq.setFullName("Raman Sehrawat");
        createReq.setPhone("9876543210");
        createReq.setRole(Role.THERAPIST);

        when(userRepository.findByEmailIgnoreCase("raman.therapist@example.com")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("raman.therapist@example.com")).thenReturn(Optional.empty());
        when(staffInvitationRepository.findByEmailIgnoreCase("raman.therapist@example.com")).thenReturn(List.of());
        when(staffInvitationRepository.findByEmailAndStatus("raman.therapist@example.com", InvitationStatus.PENDING))
                .thenReturn(Optional.empty());

        StaffInvitation[] storedInvitation = new StaffInvitation[1];
        when(staffInvitationRepository.save(any(StaffInvitation.class))).thenAnswer(inv -> {
            StaffInvitation saved = inv.getArgument(0);
            if (saved.getId() == null) {
                saved.setId("inv-raman-1");
            }
            storedInvitation[0] = saved;
            return saved;
        });

        StaffInvitationResponse createdInv = invitationService.createInvitation(createReq, "admin@ayursutra.com");
        assertEquals(InvitationStatus.PENDING, createdInv.getStatus());
        assertNotNull(createdInv.getInvitationToken());
        verify(emailService).sendStaffInvitationEmail(
                "raman.therapist@example.com",
                "Raman Sehrawat",
                Role.THERAPIST,
                createdInv.getInvitationLink()
        );

        // Registration using invitation token
        StaffRegistrationRequest regReq = new StaffRegistrationRequest();
        regReq.setToken(createdInv.getInvitationToken());
        regReq.setEmail("raman.therapist@example.com");
        regReq.setFullName("Raman Sehrawat");
        regReq.setPhone("9876543210");
        regReq.setPassword("secret123");
        regReq.setQualification("DAPT");
        regReq.setSpecialization("Panchakarma");

        User[] storedUser = new User[1];
        Therapist[] storedTherapist = new Therapist[1];
        when(staffInvitationRepository.findByInvitationToken(createdInv.getInvitationToken()))
                .thenAnswer(inv -> Optional.ofNullable(storedInvitation[0]));
        when(userRepository.existsByEmailIgnoreCase("raman.therapist@example.com")).thenReturn(false);
        when(userRepository.existsByEmail("raman.therapist@example.com")).thenReturn(false);
        when(passwordEncoder.encode(anyString())).thenReturn("encoded-pass");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            if (u.getId() == null) {
                u.setId("user-raman-1");
            }
            storedUser[0] = u;
            return u;
        });
        when(therapistRepository.save(any(Therapist.class))).thenAnswer(inv -> {
            Therapist t = inv.getArgument(0);
            if (t.getId() == null) {
                t.setId("ther-raman-1");
            }
            storedTherapist[0] = t;
            return t;
        });

        invitationService.registerStaff(regReq);

        assertEquals(InvitationStatus.ACCEPTED, storedInvitation[0].getStatus());
        assertEquals("user-raman-1", storedInvitation[0].getRegisteredUserId());
        assertEquals(VerificationStatus.PENDING_VERIFICATION, storedUser[0].getVerificationStatus());
        assertFalse(storedUser[0].isEnabled());
        assertFalse(storedTherapist[0].isAvailable());

        // Staff verification approval
        when(userRepository.findById("user-raman-1")).thenAnswer(inv -> Optional.ofNullable(storedUser[0]));
        when(therapistRepository.findByUserId("user-raman-1")).thenAnswer(inv -> Optional.ofNullable(storedTherapist[0]));
        when(staffInvitationRepository.findByRegisteredUserId("user-raman-1"))
                .thenAnswer(inv -> List.of(storedInvitation[0]));

        StaffVerificationApplicationResponse approved = verificationService.approveApplication("user-raman-1", "admin@ayursutra.com");
        assertEquals(VerificationStatus.APPROVED, approved.getVerificationStatus());
        assertTrue(approved.isEnabled());
        assertTrue(storedTherapist[0].isAvailable());

        // Querying invitations after approval must still show ACCEPTED
        when(staffInvitationRepository.findByClinicIdOrderByCreatedAtDesc("CLINIC-MAIN"))
                .thenAnswer(inv -> List.of(storedInvitation[0]));
        List<StaffInvitationResponse> invitations = invitationService.getAllInvitations("CLINIC-MAIN", Role.THERAPIST, null);
        assertEquals(1, invitations.size());
        assertEquals(InvitationStatus.ACCEPTED, invitations.get(0).getStatus());
        assertFalse(invitations.get(0).isExpired());
    }

    @Test
    @DisplayName("resendInvitation and revokeInvitation reject already-accepted invitations without reverting to PENDING")
    void resendAndRevoke_RejectAlreadyAcceptedInvitation() {
        StaffInvitation acceptedInv = new StaffInvitation();
        acceptedInv.setId("inv-1");
        acceptedInv.setEmail("raman.therapist@example.com");
        acceptedInv.setRole(Role.THERAPIST);
        acceptedInv.setStatus(InvitationStatus.ACCEPTED);
        acceptedInv.setRegisteredUserId("user-raman-1");
        acceptedInv.setExpiresAt(LocalDateTime.now().plusDays(5));

        when(staffInvitationRepository.findById("inv-1")).thenReturn(Optional.of(acceptedInv));

        assertThrows(BadRequestException.class, () -> invitationService.resendInvitation("inv-1", "admin@ayursutra.com"));
        assertThrows(BadRequestException.class, () -> invitationService.revokeInvitation("inv-1", "admin@ayursutra.com"));

        assertEquals(InvitationStatus.ACCEPTED, acceptedInv.getStatus());
        verify(staffInvitationRepository, never()).save(any());
    }

    @Test
    @DisplayName("Stale PENDING invitation with registeredUserId is reconciled to ACCEPTED on read and on approval")
    void stalePendingInvitationWithRegisteredUser_ReconciledToAccepted() {
        StaffInvitation staleInv = new StaffInvitation();
        staleInv.setId("inv-raman-stale");
        staleInv.setEmail("raman.therapist@example.com");
        staleInv.setRole(Role.THERAPIST);
        staleInv.setClinicId("CLINIC-MAIN");
        staleInv.setStatus(InvitationStatus.PENDING);
        staleInv.setRegisteredUserId("user-raman-1");
        staleInv.setExpiresAt(LocalDateTime.now().plusDays(7));

        User approvedUser = new User();
        approvedUser.setId("user-raman-1");
        approvedUser.setFullName("Raman Sehrawat");
        approvedUser.setEmail("raman.therapist@example.com");
        approvedUser.setRole(Role.THERAPIST);
        approvedUser.setVerificationStatus(VerificationStatus.APPROVED);
        approvedUser.setEnabled(true);

        when(staffInvitationRepository.findByClinicIdOrderByCreatedAtDesc("CLINIC-MAIN")).thenReturn(List.of(staleInv));
        when(staffInvitationRepository.save(any(StaffInvitation.class))).thenAnswer(inv -> inv.getArgument(0));

        List<StaffInvitationResponse> fetched = invitationService.getAllInvitations("CLINIC-MAIN", Role.THERAPIST, null);
        assertEquals(1, fetched.size());
        assertEquals(InvitationStatus.ACCEPTED, fetched.get(0).getStatus());
        assertEquals(InvitationStatus.ACCEPTED, staleInv.getStatus());
        verify(staffInvitationRepository).save(staleInv);

        // Also confirm approveApplication synchronizes a linked PENDING invitation
        staleInv.setStatus(InvitationStatus.PENDING);
        when(userRepository.findById("user-raman-1")).thenReturn(Optional.of(approvedUser));
        when(therapistRepository.findByUserId("user-raman-1")).thenReturn(Optional.empty());
        when(therapistRepository.findByEmail("raman.therapist@example.com")).thenReturn(Optional.empty());
        when(staffInvitationRepository.findByRegisteredUserId("user-raman-1")).thenReturn(List.of(staleInv));

        verificationService.approveApplication("user-raman-1", "admin@ayursutra.com");
        assertEquals(InvitationStatus.ACCEPTED, staleInv.getStatus());
    }

    @Test
    @DisplayName("Pending overdue invitation expires cleanly and active PENDING invitation can still be resent and revoked")
    void pendingOverdueAndResendRevokeBehaviourPreserved() {
        StaffInvitation expiredPending = new StaffInvitation();
        expiredPending.setId("inv-exp");
        expiredPending.setEmail("newtherapist@example.com");
        expiredPending.setRole(Role.THERAPIST);
        expiredPending.setClinicId("CLINIC-MAIN");
        expiredPending.setStatus(InvitationStatus.PENDING);
        expiredPending.setExpiresAt(LocalDateTime.now().minusHours(2));

        StaffInvitation activePending = new StaffInvitation();
        activePending.setId("inv-act");
        activePending.setEmail("active@example.com");
        activePending.setRole(Role.THERAPIST);
        activePending.setClinicId("CLINIC-MAIN");
        activePending.setStatus(InvitationStatus.PENDING);
        activePending.setInvitationToken("old-token");
        activePending.setExpiresAt(LocalDateTime.now().plusDays(1));

        when(userRepository.findByEmailIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(userRepository.findByEmail(anyString())).thenReturn(Optional.empty());
        when(staffInvitationRepository.findByClinicIdOrderByCreatedAtDesc("CLINIC-MAIN"))
                .thenReturn(List.of(expiredPending, activePending));
        when(staffInvitationRepository.save(any(StaffInvitation.class))).thenAnswer(inv -> inv.getArgument(0));

        List<StaffInvitationResponse> list = invitationService.getAllInvitations("CLINIC-MAIN", Role.THERAPIST, null);
        assertEquals(InvitationStatus.EXPIRED, list.get(0).getStatus());
        assertEquals(InvitationStatus.PENDING, list.get(1).getStatus());

        when(staffInvitationRepository.findById("inv-exp")).thenReturn(Optional.of(expiredPending));
        StaffInvitationResponse resent = invitationService.resendInvitation("inv-exp", "admin@ayursutra.com");
        assertEquals(InvitationStatus.PENDING, resent.getStatus());
        assertFalse(resent.isExpired());
        verify(emailService).sendStaffInvitationEmail(
                "newtherapist@example.com",
                null,
                Role.THERAPIST,
                resent.getInvitationLink()
        );

        when(staffInvitationRepository.findById("inv-act")).thenReturn(Optional.of(activePending));
        StaffInvitationResponse revoked = invitationService.revokeInvitation("inv-act", "admin@ayursutra.com");
        assertEquals(InvitationStatus.REVOKED, revoked.getStatus());
        verify(emailService, never()).sendStaffInvitationEmail(
                eq("active@example.com"),
                any(),
                any(),
                anyString()
        );
    }

    @Test
    @DisplayName("createInvitation sends invitation emails for DOCTOR, THERAPIST, and RECEPTIONIST with registration URL")
    void createInvitation_SendsEmailForAllStaffRoles() {
        Role[] roles = {Role.DOCTOR, Role.THERAPIST, Role.RECEPTIONIST};
        String[] emails = {"doc@example.com", "ther@example.com", "rec@example.com"};
        String[] names = {"Dr. Ananya Sharma", "Vikram Joshi", "Meera Nair"};

        when(userRepository.findByEmailIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(userRepository.findByEmail(anyString())).thenReturn(Optional.empty());
        when(staffInvitationRepository.findByEmailIgnoreCase(anyString())).thenReturn(List.of());
        when(staffInvitationRepository.findByEmailAndStatus(anyString(), eq(InvitationStatus.PENDING)))
                .thenReturn(Optional.empty());
        when(staffInvitationRepository.save(any(StaffInvitation.class))).thenAnswer(inv -> {
            StaffInvitation saved = inv.getArgument(0);
            if (saved.getId() == null) {
                saved.setId("inv-" + saved.getRole().name());
            }
            return saved;
        });

        for (int i = 0; i < roles.length; i++) {
            CreateStaffInvitationRequest req = new CreateStaffInvitationRequest();
            req.setEmail(emails[i]);
            req.setFullName(names[i]);
            req.setRole(roles[i]);

            StaffInvitationResponse response = invitationService.createInvitation(req, "admin@ayursutra.com");

            assertTrue(response.getInvitationLink().startsWith("http://localhost:5173/staff/register?token="));
            verify(emailService).sendStaffInvitationEmail(
                    emails[i],
                    names[i],
                    roles[i],
                    response.getInvitationLink()
            );
        }
    }

    @Test
    @DisplayName("resendInvitation sends newly generated link and invalidates old token; expired tokens are rejected")
    void resendInvalidatesOldToken_AndExpiredTokenRejected() {
        StaffInvitation inv = new StaffInvitation();
        inv.setId("inv-resend");
        inv.setEmail("doc.resend@example.com");
        inv.setFullName("Dr. Kavya Rao");
        inv.setRole(Role.DOCTOR);
        inv.setStatus(InvitationStatus.PENDING);
        inv.setInvitationToken("old-token-123");
        inv.setExpiresAt(LocalDateTime.now().plusDays(1));

        when(staffInvitationRepository.findById("inv-resend")).thenReturn(Optional.of(inv));
        when(staffInvitationRepository.save(any(StaffInvitation.class))).thenAnswer(a -> a.getArgument(0));

        StaffInvitationResponse resent = invitationService.resendInvitation("inv-resend", "admin@ayursutra.com");

        assertNotEquals("old-token-123", resent.getInvitationToken());
        assertEquals(inv.getInvitationToken(), resent.getInvitationToken());
        assertTrue(resent.getInvitationLink().endsWith("/staff/register?token=" + resent.getInvitationToken()));
        verify(emailService).sendStaffInvitationEmail(
                "doc.resend@example.com",
                "Dr. Kavya Rao",
                Role.DOCTOR,
                resent.getInvitationLink()
        );

        // Old token is no longer present in repository
        when(staffInvitationRepository.findByInvitationToken("old-token-123")).thenReturn(Optional.empty());
        assertThrows(RuntimeException.class, () -> invitationService.getInvitationByToken("old-token-123"));

        // Expired token is marked EXPIRED and rejected
        StaffInvitation expired = new StaffInvitation();
        expired.setId("inv-expired-check");
        expired.setEmail("expired@example.com");
        expired.setRole(Role.RECEPTIONIST);
        expired.setStatus(InvitationStatus.PENDING);
        expired.setInvitationToken("expired-token-999");
        expired.setExpiresAt(LocalDateTime.now().minusMinutes(5));

        when(staffInvitationRepository.findByInvitationToken("expired-token-999")).thenReturn(Optional.of(expired));
        assertThrows(RuntimeException.class, () -> invitationService.getInvitationByToken("expired-token-999"));
        assertEquals(InvitationStatus.EXPIRED, expired.getStatus());

        StaffRegistrationRequest regReq = new StaffRegistrationRequest();
        regReq.setToken("expired-token-999");
        assertThrows(RuntimeException.class, () -> invitationService.registerStaff(regReq));
    }

    @Test
    @DisplayName("createInvitation rolls back saved invitation and restores prior pending invitation when SMTP fails")
    void createInvitation_EmailFailure_RollsBackState() {
        StaffInvitation previousPending = new StaffInvitation();
        previousPending.setId("inv-prev");
        previousPending.setEmail("fail@example.com");
        previousPending.setRole(Role.DOCTOR);
        previousPending.setStatus(InvitationStatus.PENDING);
        previousPending.setInvitationToken("prev-token");

        CreateStaffInvitationRequest req = new CreateStaffInvitationRequest();
        req.setEmail("fail@example.com");
        req.setFullName("Dr. Fail Case");
        req.setRole(Role.DOCTOR);

        when(userRepository.findByEmailIgnoreCase("fail@example.com")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("fail@example.com")).thenReturn(Optional.empty());
        when(staffInvitationRepository.findByEmailIgnoreCase("fail@example.com")).thenReturn(List.of(previousPending));
        when(staffInvitationRepository.findByEmailAndStatus("fail@example.com", InvitationStatus.PENDING))
                .thenReturn(Optional.of(previousPending));

        StaffInvitation[] newlyCreated = new StaffInvitation[1];
        when(staffInvitationRepository.save(any(StaffInvitation.class))).thenAnswer(a -> {
            StaffInvitation s = a.getArgument(0);
            if (s != previousPending && s.getId() == null) {
                s.setId("inv-new-failed");
                newlyCreated[0] = s;
            }
            return s;
        });

        doThrow(new EmailDeliveryException("SMTP connection failed"))
                .when(emailService)
                .sendStaffInvitationEmail(anyString(), any(), any(), anyString());

        EmailDeliveryException thrown = assertThrows(
                EmailDeliveryException.class,
                () -> invitationService.createInvitation(req, "admin@ayursutra.com")
        );
        assertTrue(thrown.getMessage().contains("SMTP connection failed"));

        assertNotNull(newlyCreated[0]);
        verify(staffInvitationRepository).delete(newlyCreated[0]);
        assertEquals(InvitationStatus.PENDING, previousPending.getStatus());
        verify(auditService, never()).log(eq(AuditAction.CREATE), eq("StaffInvitation"), any(), any(), any());
    }

    @Test
    @DisplayName("resendInvitation restores previous token, status, and expiry when SMTP fails")
    void resendInvitation_EmailFailure_RestoresPreviousState() {
        LocalDateTime originalExpiry = LocalDateTime.now().minusDays(1);
        StaffInvitation existing = new StaffInvitation();
        existing.setId("inv-resend-fail");
        existing.setEmail("resend.fail@example.com");
        existing.setFullName("Meera Receptionist");
        existing.setRole(Role.RECEPTIONIST);
        existing.setStatus(InvitationStatus.EXPIRED);
        existing.setInvitationToken("original-token");
        existing.setExpiresAt(originalExpiry);

        when(staffInvitationRepository.findById("inv-resend-fail")).thenReturn(Optional.of(existing));
        when(staffInvitationRepository.save(any(StaffInvitation.class))).thenAnswer(a -> a.getArgument(0));
        doThrow(new EmailDeliveryException("SMTP authentication failed"))
                .when(emailService)
                .sendStaffInvitationEmail(anyString(), any(), any(), anyString());

        assertThrows(
                EmailDeliveryException.class,
                () -> invitationService.resendInvitation("inv-resend-fail", "admin@ayursutra.com")
        );

        assertEquals(InvitationStatus.EXPIRED, existing.getStatus());
        assertEquals("original-token", existing.getInvitationToken());
        assertEquals(originalExpiry, existing.getExpiresAt());
        verify(auditService, never()).log(eq(AuditAction.UPDATE), eq("StaffInvitation"), any(), any(), any());
    }

    @Test
    @DisplayName("Existing registration and document upload fields persist cleanly for Doctor and Receptionist")
    void registrationWithUploadedDocuments_PersistsForDoctorAndReceptionist() {
        StaffInvitation docInv = new StaffInvitation();
        docInv.setId("inv-doc");
        docInv.setEmail("doctor.docs@example.com");
        docInv.setRole(Role.DOCTOR);
        docInv.setStatus(InvitationStatus.PENDING);
        docInv.setInvitationToken("doc-token-1");
        docInv.setExpiresAt(LocalDateTime.now().plusDays(5));

        when(staffInvitationRepository.findByInvitationToken("doc-token-1")).thenReturn(Optional.of(docInv));
        when(userRepository.existsByEmailIgnoreCase("doctor.docs@example.com")).thenReturn(false);
        when(userRepository.existsByEmail("doctor.docs@example.com")).thenReturn(false);
        when(passwordEncoder.encode(anyString())).thenReturn("encoded");
        when(userRepository.save(any(User.class))).thenAnswer(a -> {
            User u = a.getArgument(0);
            u.setId("user-doc-1");
            return u;
        });
        when(staffInvitationRepository.save(any(StaffInvitation.class))).thenAnswer(a -> a.getArgument(0));

        StaffRegistrationRequest docReq = new StaffRegistrationRequest();
        docReq.setToken("doc-token-1");
        docReq.setEmail("doctor.docs@example.com");
        docReq.setFullName("Dr. Suman Verma");
        docReq.setPhone("9811111111");
        docReq.setPassword("Pass@123");
        docReq.setDegreeCertificateUrl("/api/documents/degree.pdf");
        docReq.setRegistrationCertificateUrl("/api/documents/reg.pdf");

        invitationService.registerStaff(docReq);

        ArgumentCaptor<Doctor> doctorCaptor = ArgumentCaptor.forClass(Doctor.class);
        verify(doctorRepository).save(doctorCaptor.capture());
        assertEquals("/api/documents/degree.pdf", doctorCaptor.getValue().getDegreeCertificateUrl());
        assertEquals("/api/documents/reg.pdf", doctorCaptor.getValue().getRegistrationCertificateUrl());
        assertEquals(InvitationStatus.ACCEPTED, docInv.getStatus());

        // Receptionist document persistence
        StaffInvitation recInv = new StaffInvitation();
        recInv.setId("inv-rec");
        recInv.setEmail("rec.docs@example.com");
        recInv.setRole(Role.RECEPTIONIST);
        recInv.setStatus(InvitationStatus.PENDING);
        recInv.setInvitationToken("rec-token-1");
        recInv.setExpiresAt(LocalDateTime.now().plusDays(5));

        when(staffInvitationRepository.findByInvitationToken("rec-token-1")).thenReturn(Optional.of(recInv));
        when(userRepository.existsByEmailIgnoreCase("rec.docs@example.com")).thenReturn(false);
        when(userRepository.existsByEmail("rec.docs@example.com")).thenReturn(false);

        StaffRegistrationRequest recReq = new StaffRegistrationRequest();
        recReq.setToken("rec-token-1");
        recReq.setEmail("rec.docs@example.com");
        recReq.setFullName("Pooja Kulkarni");
        recReq.setPhone("9822222222");
        recReq.setPassword("Pass@123");
        recReq.setIdProofDocumentUrl("/api/documents/idproof.pdf");

        invitationService.registerStaff(recReq);

        ArgumentCaptor<Receptionist> recCaptor = ArgumentCaptor.forClass(Receptionist.class);
        verify(receptionistRepository).save(recCaptor.capture());
        assertEquals("/api/documents/idproof.pdf", recCaptor.getValue().getIdProofDocumentUrl());
        assertEquals(InvitationStatus.ACCEPTED, recInv.getStatus());
    }

    @Test
    @DisplayName("createInvitation blocks duplicate invitations once candidate is pending verification or already accepted")
    void createInvitation_BlocksDuplicatesAfterRegistration() {
        CreateStaffInvitationRequest req = new CreateStaffInvitationRequest();
        req.setEmail("raman.therapist@example.com");
        req.setRole(Role.THERAPIST);

        User pendingUser = new User();
        pendingUser.setId("user-raman-1");
        pendingUser.setEmail("raman.therapist@example.com");
        pendingUser.setRole(Role.THERAPIST);
        pendingUser.setVerificationStatus(VerificationStatus.PENDING_VERIFICATION);

        when(userRepository.findByEmailIgnoreCase("raman.therapist@example.com")).thenReturn(Optional.of(pendingUser));

        assertThrows(BadRequestException.class, () -> invitationService.createInvitation(req, "admin@ayursutra.com"));
        verify(staffInvitationRepository, never()).save(any());
    }

    @Test
    @DisplayName("Invitation link uses default localhost URL when frontendUrl is blank and strips trailing slashes for custom FRONTEND_URL")
    void invitationLink_RespectsConfiguredFrontendUrlAndNormalizesTrailingSlash() {
        when(userRepository.findByEmailIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(userRepository.findByEmail(anyString())).thenReturn(Optional.empty());
        when(staffInvitationRepository.findByEmailIgnoreCase(anyString())).thenReturn(List.of());
        when(staffInvitationRepository.findByEmailAndStatus(anyString(), eq(InvitationStatus.PENDING)))
                .thenReturn(Optional.empty());
        when(staffInvitationRepository.save(any(StaffInvitation.class))).thenAnswer(a -> {
            StaffInvitation s = a.getArgument(0);
            if (s.getId() == null) {
                s.setId("inv-url-test");
            }
            return s;
        });

        // 1. Default localhost URL
        CreateStaffInvitationRequest defaultReq = new CreateStaffInvitationRequest();
        defaultReq.setEmail("default.url@example.com");
        defaultReq.setFullName("Dr. Local");
        defaultReq.setRole(Role.DOCTOR);

        StaffInvitationResponse defaultRes = invitationService.createInvitation(defaultReq, "admin@ayursutra.com");
        assertEquals("http://localhost:5173/staff/register?token=" + defaultRes.getInvitationToken(), defaultRes.getInvitationLink());
        verify(emailService).sendStaffInvitationEmail(
                "default.url@example.com",
                "Dr. Local",
                Role.DOCTOR,
                "http://localhost:5173/staff/register?token=" + defaultRes.getInvitationToken()
        );

        // 2. Custom FRONTEND_URL with trailing slashes across create and resend
        ReflectionTestUtils.setField(invitationService, "frontendUrl", "https://clinic.ayursutra.example///");

        CreateStaffInvitationRequest customReq = new CreateStaffInvitationRequest();
        customReq.setEmail("custom.url@example.com");
        customReq.setFullName("Vikram Therapist");
        customReq.setRole(Role.THERAPIST);

        StaffInvitationResponse customRes = invitationService.createInvitation(customReq, "admin@ayursutra.com");
        String expectedCreatedUrl = "https://clinic.ayursutra.example/staff/register?token=" + customRes.getInvitationToken();
        assertEquals(expectedCreatedUrl, customRes.getInvitationLink());
        verify(emailService).sendStaffInvitationEmail(
                "custom.url@example.com",
                "Vikram Therapist",
                Role.THERAPIST,
                expectedCreatedUrl
        );

        StaffInvitation savedForResend = new StaffInvitation();
        savedForResend.setId("inv-custom-resend");
        savedForResend.setEmail("custom.url@example.com");
        savedForResend.setFullName("Vikram Therapist");
        savedForResend.setRole(Role.THERAPIST);
        savedForResend.setStatus(InvitationStatus.PENDING);
        savedForResend.setInvitationToken(customRes.getInvitationToken());
        savedForResend.setExpiresAt(LocalDateTime.now().plusDays(2));

        when(staffInvitationRepository.findById("inv-custom-resend")).thenReturn(Optional.of(savedForResend));
        StaffInvitationResponse resentRes = invitationService.resendInvitation("inv-custom-resend", "admin@ayursutra.com");
        String expectedResentUrl = "https://clinic.ayursutra.example/staff/register?token=" + resentRes.getInvitationToken();
        assertNotEquals(customRes.getInvitationToken(), resentRes.getInvitationToken());
        assertEquals(expectedResentUrl, resentRes.getInvitationLink());
        verify(emailService).sendStaffInvitationEmail(
                "custom.url@example.com",
                "Vikram Therapist",
                Role.THERAPIST,
                expectedResentUrl
        );

        // 3. Blank frontendUrl falls back safely to localhost default
        ReflectionTestUtils.setField(invitationService, "frontendUrl", "   ");
        StaffInvitationResponse blankFallbackRes = invitationService.resendInvitation("inv-custom-resend", "admin@ayursutra.com");
        assertTrue(blankFallbackRes.getInvitationLink().startsWith("http://localhost:5173/staff/register?token="));
        verify(emailService).sendStaffInvitationEmail(
                "custom.url@example.com",
                "Vikram Therapist",
                Role.THERAPIST,
                blankFallbackRes.getInvitationLink()
        );
    }
}
