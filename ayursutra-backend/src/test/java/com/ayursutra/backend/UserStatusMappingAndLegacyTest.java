package com.ayursutra.backend;

import com.ayursutra.constant.Role;
import com.ayursutra.constant.VerificationStatus;
import com.ayursutra.dto.request.LoginRequest;
import com.ayursutra.dto.response.StaffVerificationApplicationResponse;
import com.ayursutra.dto.response.UserResponse;
import com.ayursutra.entity.Doctor;
import com.ayursutra.entity.User;
import com.ayursutra.exception.BadRequestException;
import com.ayursutra.mapper.UserMapper;
import com.ayursutra.repository.DoctorRepository;
import com.ayursutra.repository.PatientRepository;
import com.ayursutra.repository.ReceptionistRepository;
import com.ayursutra.repository.StaffInvitationRepository;
import com.ayursutra.repository.TherapistRepository;
import com.ayursutra.repository.UserRepository;
import com.ayursutra.security.JwtService;
import com.ayursutra.service.AuditService;
import com.ayursutra.service.NotificationService;
import com.ayursutra.service.impl.AuthenticationServiceImpl;
import com.ayursutra.service.impl.StaffVerificationServiceImpl;
import com.ayursutra.service.impl.UserServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
public class UserStatusMappingAndLegacyTest {

    @Mock private UserRepository userRepository;
    @Mock private DoctorRepository doctorRepository;
    @Mock private TherapistRepository therapistRepository;
    @Mock private ReceptionistRepository receptionistRepository;
    @Mock private PatientRepository patientRepository;
    @Mock private StaffInvitationRepository staffInvitationRepository;
    @Mock private AuditService auditService;
    @Mock private NotificationService notificationService;
    @Mock private AuthenticationManager authenticationManager;
    @Mock private JwtService jwtService;
    @Mock private PasswordEncoder passwordEncoder;

    private StaffVerificationServiceImpl staffVerificationService;
    private AuthenticationServiceImpl authenticationService;
    private UserServiceImpl userService;

    @BeforeEach
    void setUp() {
        staffVerificationService = new StaffVerificationServiceImpl(
                userRepository,
                doctorRepository,
                therapistRepository,
                receptionistRepository,
                staffInvitationRepository,
                auditService,
                notificationService
        );
        authenticationService = new AuthenticationServiceImpl(
                authenticationManager,
                userRepository,
                jwtService,
                passwordEncoder
        );
        userService = new UserServiceImpl(
                userRepository,
                new UserMapper(),
                passwordEncoder,
                doctorRepository,
                therapistRepository,
                receptionistRepository,
                patientRepository,
                notificationService
        );
    }

    private User buildStaff(String id, Role role, boolean enabled, VerificationStatus status) {
        User u = new User();
        u.setId(id);
        u.setFullName("Staff " + id);
        u.setEmail(id + "@clinic.test");
        u.setPhone("9000000001");
        u.setRole(role);
        u.setEnabled(enabled);
        u.setVerificationStatus(status);
        return u;
    }

    @Test
    @DisplayName("Explicit verificationStatus always takes precedence over enabled in User and UserResponse")
    void explicitStatusPrecedenceOverEnabled() {
        for (VerificationStatus status : List.of(
                VerificationStatus.APPROVED,
                VerificationStatus.PENDING_VERIFICATION,
                VerificationStatus.REJECTED,
                VerificationStatus.SUSPENDED,
                VerificationStatus.INVITED,
                VerificationStatus.INVITATION_EXPIRED
        )) {
            User enabledUser = buildStaff("u-en-" + status, Role.DOCTOR, true, status);
            User disabledUser = buildStaff("u-dis-" + status, Role.THERAPIST, false, status);

            assertEquals(status, enabledUser.getEffectiveVerificationStatus());
            assertEquals(status, disabledUser.getEffectiveVerificationStatus());
            assertEquals(status, UserMapper.toResponse(enabledUser).getVerificationStatus());
            assertEquals(status, UserMapper.toResponse(disabledUser).getVerificationStatus());

            UserResponse directRespEnabled = new UserResponse("1", "N", "e@t.com", "99", Role.DOCTOR, true, status);
            UserResponse directRespDisabled = new UserResponse("2", "N", "e2@t.com", "99", Role.RECEPTIONIST, false, status);
            assertEquals(status, directRespEnabled.getVerificationStatus());
            assertEquals(status, directRespDisabled.getVerificationStatus());
        }
    }

    @Test
    @DisplayName("Disabled legacy null-status staff resolves to null (not PENDING_VERIFICATION and not APPROVED)")
    void disabledLegacyNullStatusRemainsNull() {
        User disabledLegacyDoc = buildStaff("leg-doc", Role.DOCTOR, false, null);
        User disabledLegacyTher = buildStaff("leg-ther", Role.THERAPIST, false, null);
        User disabledLegacyRec = buildStaff("leg-rec", Role.RECEPTIONIST, false, null);

        assertNull(disabledLegacyDoc.getEffectiveVerificationStatus());
        assertNull(disabledLegacyTher.getEffectiveVerificationStatus());
        assertNull(disabledLegacyRec.getEffectiveVerificationStatus());

        assertNull(UserMapper.toResponse(disabledLegacyDoc).getVerificationStatus());
        assertNull(UserMapper.toResponse(disabledLegacyTher).getVerificationStatus());
        assertNull(UserMapper.toResponse(disabledLegacyRec).getVerificationStatus());

        UserResponse sixArgDisabled = new UserResponse("leg-6", "Legacy", "leg@test.com", "99", Role.DOCTOR, false);
        assertNull(sixArgDisabled.getVerificationStatus());
    }

    @Test
    @DisplayName("Enabled legacy null-status staff and PATIENT/ADMIN resolve to APPROVED")
    void enabledLegacyAndPatientAdminResolveApproved() {
        User enabledLegacy = buildStaff("leg-active", Role.DOCTOR, true, null);
        assertEquals(VerificationStatus.APPROVED, enabledLegacy.getEffectiveVerificationStatus());
        assertEquals(VerificationStatus.APPROVED, UserMapper.toResponse(enabledLegacy).getVerificationStatus());

        User disabledPatient = buildStaff("pat-1", Role.PATIENT, false, null);
        User disabledAdmin = buildStaff("adm-1", Role.ADMIN, false, null);
        assertEquals(VerificationStatus.APPROVED, disabledPatient.getEffectiveVerificationStatus());
        assertEquals(VerificationStatus.APPROVED, disabledAdmin.getEffectiveVerificationStatus());
        assertEquals(VerificationStatus.APPROVED, UserMapper.toResponse(disabledPatient).getVerificationStatus());
        assertEquals(VerificationStatus.APPROVED, UserMapper.toResponse(disabledAdmin).getVerificationStatus());
    }

    @Test
    @DisplayName("Pending verification excludes disabled legacy null-status staff and returns only explicit PENDING_VERIFICATION")
    void pendingApplicationsExcludesDisabledLegacyAccounts() {
        User genuinePending = buildStaff("pending-1", Role.DOCTOR, false, VerificationStatus.PENDING_VERIFICATION);
        User disabledLegacy = buildStaff("legacy-dis-1", Role.DOCTOR, false, null);
        User deactivatedApproved = buildStaff("appr-dis-1", Role.DOCTOR, false, VerificationStatus.APPROVED);
        User rejected = buildStaff("rej-1", Role.THERAPIST, false, VerificationStatus.REJECTED);
        User suspended = buildStaff("susp-1", Role.RECEPTIONIST, false, VerificationStatus.SUSPENDED);

        when(userRepository.findAll()).thenReturn(List.of(
                genuinePending, disabledLegacy, deactivatedApproved, rejected, suspended
        ));
        when(doctorRepository.findByUserId("pending-1")).thenReturn(Optional.of(new Doctor()));

        List<StaffVerificationApplicationResponse> pending = staffVerificationService.getPendingApplications(null, null);

        assertEquals(1, pending.size());
        assertEquals("pending-1", pending.get(0).getUserId());
        assertEquals(VerificationStatus.PENDING_VERIFICATION, pending.get(0).getVerificationStatus());
    }

    @Test
    @DisplayName("Disabled legacy account gets deactivated login message, not pending verification message")
    void loginMessageDistinguishesDisabledLegacyFromPendingVerification() {
        User disabledLegacy = buildStaff("legacy-off", Role.DOCTOR, false, null);
        User genuinePending = buildStaff("pending-2", Role.DOCTOR, false, VerificationStatus.PENDING_VERIFICATION);
        User deactivatedApproved = buildStaff("appr-off", Role.DOCTOR, false, VerificationStatus.APPROVED);

        when(userRepository.findByEmailIgnoreCase("legacy-off@clinic.test")).thenReturn(Optional.of(disabledLegacy));
        when(userRepository.findByEmailIgnoreCase("pending-2@clinic.test")).thenReturn(Optional.of(genuinePending));
        when(userRepository.findByEmailIgnoreCase("appr-off@clinic.test")).thenReturn(Optional.of(deactivatedApproved));

        LoginRequest legacyReq = new LoginRequest();
        legacyReq.setEmail("legacy-off@clinic.test");
        legacyReq.setPassword("pass");
        DisabledException legacyEx = assertThrows(DisabledException.class, () -> authenticationService.login(legacyReq));
        assertTrue(legacyEx.getMessage().contains("deactivated"));

        LoginRequest pendingReq = new LoginRequest();
        pendingReq.setEmail("pending-2@clinic.test");
        pendingReq.setPassword("pass");
        DisabledException pendingEx = assertThrows(DisabledException.class, () -> authenticationService.login(pendingReq));
        assertTrue(pendingEx.getMessage().contains("pending verification"));

        LoginRequest apprOffReq = new LoginRequest();
        apprOffReq.setEmail("appr-off@clinic.test");
        apprOffReq.setPassword("pass");
        DisabledException apprOffEx = assertThrows(DisabledException.class, () -> authenticationService.login(apprOffReq));
        assertTrue(apprOffEx.getMessage().contains("deactivated"));
    }

    @Test
    @DisplayName("activateUser blocks unapproved/suspended/invited staff across DOCTOR, THERAPIST, and RECEPTIONIST")
    void activateUserBlocksUnverifiedStaffStatuses() {
        List<VerificationStatus> blockedStatuses = List.of(
                VerificationStatus.PENDING_VERIFICATION,
                VerificationStatus.REJECTED,
                VerificationStatus.SUSPENDED,
                VerificationStatus.INVITED,
                VerificationStatus.INVITATION_EXPIRED
        );

        for (Role role : List.of(Role.DOCTOR, Role.THERAPIST, Role.RECEPTIONIST)) {
            for (VerificationStatus status : blockedStatuses) {
                String uid = "blocked-" + role + "-" + status;
                User u = buildStaff(uid, role, false, status);
                when(userRepository.findById(uid)).thenReturn(Optional.of(u));

                BadRequestException ex = assertThrows(BadRequestException.class, () -> userService.activateUser(uid));
                assertTrue(ex.getMessage().contains("verification"), "Expected verification guidance in: " + ex.getMessage());
                assertFalse(u.isEnabled());
                assertEquals(status, u.getVerificationStatus());
            }
        }

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    @DisplayName("activateUser allows APPROVED and legacy null-status disabled staff without mutating verificationStatus, and preserves PATIENT/ADMIN")
    void activateUserAllowsApprovedLegacyAndNonStaff() {
        User deactivatedApproved = buildStaff("appr-dis", Role.DOCTOR, false, VerificationStatus.APPROVED);
        User disabledLegacy = buildStaff("legacy-dis", Role.THERAPIST, false, null);
        User disabledReceptionistLegacy = buildStaff("rec-legacy-dis", Role.RECEPTIONIST, false, null);
        User disabledPatient = buildStaff("pat-dis", Role.PATIENT, false, null);
        User disabledAdmin = buildStaff("adm-dis", Role.ADMIN, false, null);

        when(userRepository.findById("appr-dis")).thenReturn(Optional.of(deactivatedApproved));
        when(userRepository.findById("legacy-dis")).thenReturn(Optional.of(disabledLegacy));
        when(userRepository.findById("rec-legacy-dis")).thenReturn(Optional.of(disabledReceptionistLegacy));
        when(userRepository.findById("pat-dis")).thenReturn(Optional.of(disabledPatient));
        when(userRepository.findById("adm-dis")).thenReturn(Optional.of(disabledAdmin));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponse resApproved = userService.activateUser("appr-dis");
        assertTrue(resApproved.isEnabled());
        assertEquals(VerificationStatus.APPROVED, resApproved.getVerificationStatus());
        assertEquals(VerificationStatus.APPROVED, deactivatedApproved.getVerificationStatus());

        UserResponse resLegacy = userService.activateUser("legacy-dis");
        assertTrue(resLegacy.isEnabled());
        assertNull(disabledLegacy.getVerificationStatus());

        UserResponse resRecLegacy = userService.activateUser("rec-legacy-dis");
        assertTrue(resRecLegacy.isEnabled());
        assertNull(disabledReceptionistLegacy.getVerificationStatus());

        UserResponse resPatient = userService.activateUser("pat-dis");
        assertTrue(resPatient.isEnabled());
        assertEquals(VerificationStatus.APPROVED, resPatient.getVerificationStatus());

        UserResponse resAdmin = userService.activateUser("adm-dis");
        assertTrue(resAdmin.isEnabled());
        assertEquals(VerificationStatus.APPROVED, resAdmin.getVerificationStatus());
    }
}
