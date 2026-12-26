package com.ayursutra.backend;

import com.ayursutra.constant.InvitationStatus;
import com.ayursutra.constant.Role;
import com.ayursutra.constant.VerificationStatus;
import com.ayursutra.dto.request.CreateDoctorWithAccountRequest;
import com.ayursutra.dto.request.CreateStaffInvitationRequest;
import com.ayursutra.dto.request.CreateTherapistWithAccountRequest;
import com.ayursutra.dto.request.DoctorRequest;
import com.ayursutra.dto.request.RegisterUserRequest;
import com.ayursutra.dto.request.StaffRegistrationRequest;
import com.ayursutra.dto.request.TherapistRequest;
import com.ayursutra.dto.response.DoctorResponse;
import com.ayursutra.dto.response.TherapistResponse;
import com.ayursutra.dto.response.UserResponse;
import com.ayursutra.entity.Doctor;
import com.ayursutra.entity.Receptionist;
import com.ayursutra.entity.StaffInvitation;
import com.ayursutra.entity.Therapist;
import com.ayursutra.entity.User;
import com.ayursutra.exception.BadRequestException;
import com.ayursutra.mapper.DoctorMapper;
import com.ayursutra.mapper.TherapistMapper;
import com.ayursutra.mapper.UserMapper;
import com.ayursutra.repository.DoctorRepository;
import com.ayursutra.repository.PatientRepository;
import com.ayursutra.repository.ReceptionistRepository;
import com.ayursutra.repository.StaffInvitationRepository;
import com.ayursutra.repository.TherapistRepository;
import com.ayursutra.repository.UserRepository;
import com.ayursutra.service.AuditService;
import com.ayursutra.service.EmailService;
import com.ayursutra.service.NotificationService;
import com.ayursutra.service.impl.DoctorServiceImpl;
import com.ayursutra.service.impl.StaffInvitationServiceImpl;
import com.ayursutra.service.impl.TherapistServiceImpl;
import com.ayursutra.service.impl.UserServiceImpl;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.lang.reflect.Method;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class StaffDuplicateAndReinvitationTest {

    @Mock private UserRepository userRepository;
    @Mock private DoctorRepository doctorRepository;
    @Mock private TherapistRepository therapistRepository;
    @Mock private ReceptionistRepository receptionistRepository;
    @Mock private PatientRepository patientRepository;
    @Mock private StaffInvitationRepository staffInvitationRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private AuditService auditService;
    @Mock private NotificationService notificationService;
    @Mock private EmailService emailService;

    private UserServiceImpl userService;
    private StaffInvitationServiceImpl invitationService;
    private DoctorServiceImpl doctorService;
    private TherapistServiceImpl therapistService;

    @BeforeEach
    void setUp() {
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
        doctorService = new DoctorServiceImpl(
                doctorRepository,
                userRepository,
                new DoctorMapper(),
                passwordEncoder,
                therapistRepository,
                receptionistRepository
        );
        therapistService = new TherapistServiceImpl(
                therapistRepository,
                new TherapistMapper(),
                null,
                patientRepository,
                userRepository,
                passwordEncoder,
                doctorRepository,
                receptionistRepository
        );
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    private void authenticateAsAdmin() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        "admin@ayursutra.com",
                        "N/A",
                        List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))
                )
        );
    }

    @Test
    @DisplayName("UserServiceImpl.register normalizes emails and blocks case-insensitive cross-collection duplicates")
    void userRegisterNormalizesEmailAndBlocksCrossCollectionDuplicates() {
        authenticateAsAdmin();
        RegisterUserRequest req = new RegisterUserRequest();
        req.setFullName("  Dr. MixCase  ");
        req.setEmail("  Mixed.Case@Clinic.COM ");
        req.setPhone("  9876543210 ");
        req.setPassword("Secret@123");
        req.setRole(Role.RECEPTIONIST);

        when(userRepository.existsByEmailIgnoreCase("mixed.case@clinic.com")).thenReturn(false);
        when(userRepository.existsByEmail("Mixed.Case@Clinic.COM")).thenReturn(false);
        when(doctorRepository.existsByEmailIgnoreCase("mixed.case@clinic.com")).thenReturn(true);

        BadRequestException dupEx = assertThrows(BadRequestException.class, () -> userService.register(req));
        assertTrue(dupEx.getMessage().contains("mixed.case@clinic.com"));
        verify(userRepository, never()).save(any(User.class));
        verify(receptionistRepository, never()).save(any(Receptionist.class));
    }

    @Test
    @DisplayName("Direct Receptionist registration creates both APPROVED User and linked available Receptionist")
    void directReceptionistRegistrationCreatesUserAndReceptionistProfile() {
        authenticateAsAdmin();
        RegisterUserRequest req = new RegisterUserRequest();
        req.setFullName("  Priya Sharma ");
        req.setEmail("  Priya.Sharma@Clinic.COM ");
        req.setPhone("  9876543211 ");
        req.setPassword("Secret@123");
        req.setRole(Role.RECEPTIONIST);

        when(passwordEncoder.encode("Secret@123")).thenReturn("ENC_PWD");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId("user-rec-100");
            return u;
        });
        when(receptionistRepository.save(any(Receptionist.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponse res = userService.register(req);

        assertEquals("priya.sharma@clinic.com", res.getEmail());
        assertEquals("Priya Sharma", res.getFullName());
        assertTrue(res.isEnabled());
        assertEquals(VerificationStatus.APPROVED, res.getVerificationStatus());

        ArgumentCaptor<Receptionist> recCaptor = ArgumentCaptor.forClass(Receptionist.class);
        verify(receptionistRepository).save(recCaptor.capture());
        Receptionist savedRec = recCaptor.getValue();
        assertEquals("user-rec-100", savedRec.getUserId());
        assertEquals("priya.sharma@clinic.com", savedRec.getEmail());
        assertEquals("Priya Sharma", savedRec.getFullName());
        assertTrue(savedRec.isAvailable());
    }

    @Test
    @DisplayName("createInvitation blocks REJECTED, SUSPENDED, APPROVED, PENDING_VERIFICATION, and deactivated legacy emails without mutating or emailing")
    void createInvitationBlocksRejectedSuspendedLegacyAndActiveAccounts() {
        for (VerificationStatus status : List.of(
                VerificationStatus.APPROVED,
                VerificationStatus.PENDING_VERIFICATION,
                VerificationStatus.REJECTED,
                VerificationStatus.SUSPENDED
        )) {
            String email = status.name().toLowerCase() + "@clinic.com";
            User existing = new User();
            existing.setId("u-" + status);
            existing.setEmail(email);
            existing.setRole(Role.DOCTOR);
            existing.setEnabled(false);
            existing.setVerificationStatus(status);

            when(userRepository.findByEmailIgnoreCase(email)).thenReturn(Optional.of(existing));

            CreateStaffInvitationRequest req = new CreateStaffInvitationRequest();
            req.setEmail("  " + email.toUpperCase() + " ");
            req.setFullName("Candidate");
            req.setPhone("9876543210");
            req.setRole(Role.DOCTOR);

            BadRequestException ex = assertThrows(BadRequestException.class,
                    () -> invitationService.createInvitation(req, "admin@clinic.com"));
            assertFalse(ex.getMessage().isBlank());
        }

        User legacyDisabled = new User();
        legacyDisabled.setId("u-legacy");
        legacyDisabled.setEmail("legacy@clinic.com");
        legacyDisabled.setRole(Role.THERAPIST);
        legacyDisabled.setEnabled(false);
        legacyDisabled.setVerificationStatus(null);
        when(userRepository.findByEmailIgnoreCase("legacy@clinic.com")).thenReturn(Optional.of(legacyDisabled));

        CreateStaffInvitationRequest legReq = new CreateStaffInvitationRequest();
        legReq.setEmail("Legacy@Clinic.com");
        legReq.setFullName("Legacy Staff");
        legReq.setPhone("9876543210");
        legReq.setRole(Role.THERAPIST);
        assertThrows(BadRequestException.class, () -> invitationService.createInvitation(legReq, "admin@clinic.com"));

        verify(userRepository, never()).save(any(User.class));
        verify(staffInvitationRepository, never()).save(any(StaffInvitation.class));
        verify(emailService, never()).sendStaffInvitationEmail(anyString(), anyString(), any(), anyString());
    }

    @Test
    @DisplayName("registerStaff rejects duplicate licenseNumber and cross-collection email before writing User or Invitation")
    void registerStaffValidatesDuplicatesBeforePersistingUser() {
        StaffInvitation inv = new StaffInvitation();
        inv.setId("inv-1");
        inv.setInvitationToken("tok-1");
        inv.setEmail("doc.dup@clinic.com");
        inv.setRole(Role.DOCTOR);
        inv.setStatus(InvitationStatus.PENDING);
        inv.setExpiresAt(LocalDateTime.now().plusDays(2));

        when(staffInvitationRepository.findByInvitationToken("tok-1")).thenReturn(Optional.of(inv));
        when(doctorRepository.existsByLicenseNumber("LIC-DUP-1")).thenReturn(true);

        StaffRegistrationRequest req = new StaffRegistrationRequest();
        req.setToken("tok-1");
        req.setFullName("Dr. Dup");
        req.setEmail("DOC.DUP@CLINIC.COM");
        req.setPhone("9876543210");
        req.setPassword("Secret@123");
        req.setMedicalRegistrationNumber("  LIC-DUP-1 ");

        BadRequestException ex = assertThrows(BadRequestException.class, () -> invitationService.registerStaff(req));
        assertTrue(ex.getMessage().contains("LIC-DUP-1"));

        verify(userRepository, never()).save(any(User.class));
        verify(doctorRepository, never()).save(any(Doctor.class));
        verify(staffInvitationRepository, never()).save(any(StaffInvitation.class));
    }

    @Test
    @DisplayName("createDoctorWithAccount and createTherapistWithAccount prevent duplicates and create APPROVED linked profiles")
    void atomicDoctorAndTherapistCreation() {
        CreateDoctorWithAccountRequest docDupReq = new CreateDoctorWithAccountRequest(
                "Dr. Dup", "Therapist@Clinic.COM", "Secret@123", "9876543210",
                "Kayachikitsa", "BAMS", 6, "LIC-500", true
        );
        when(therapistRepository.existsByEmailIgnoreCase("therapist@clinic.com")).thenReturn(true);
        assertThrows(BadRequestException.class, () -> doctorService.createDoctorWithAccount(docDupReq));
        verify(userRepository, never()).save(any(User.class));

        CreateDoctorWithAccountRequest docOkReq = new CreateDoctorWithAccountRequest(
                "  Dr. Ananya Rao ", " Ananya.Rao@Clinic.COM ", "Secret@123", " 9876543212 ",
                " Kayachikitsa ", " BAMS ", 8, " LIC-800 ", true
        );
        when(passwordEncoder.encode("Secret@123")).thenReturn("ENC_DOC");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId("u-doc-800");
            return u;
        });
        when(doctorRepository.save(any(Doctor.class))).thenAnswer(inv -> {
            Doctor d = inv.getArgument(0);
            d.setId("doc-800");
            return d;
        });

        DoctorResponse docRes = doctorService.createDoctorWithAccount(docOkReq);
        assertEquals("u-doc-800", docRes.getUserId());
        assertEquals("ananya.rao@clinic.com", docRes.getEmail());
        assertEquals("LIC-800", docRes.getLicenseNumber());
        assertEquals(Boolean.TRUE, docRes.getEnabled());
        assertEquals(VerificationStatus.APPROVED, docRes.getVerificationStatus());

        CreateTherapistWithAccountRequest therOkReq = new CreateTherapistWithAccountRequest(
                " Meera Nair ", " Meera.Nair@Clinic.COM ", "Secret@123", " 9876543213 ",
                " Panchakarma ", " BPT ", 4, " SENIOR ", true
        );
        when(passwordEncoder.encode("Secret@123")).thenReturn("ENC_THER");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId("u-ther-900");
            return u;
        });
        when(therapistRepository.save(any(Therapist.class))).thenAnswer(inv -> {
            Therapist t = inv.getArgument(0);
            t.setId("ther-900");
            return t;
        });

        TherapistResponse therRes = therapistService.createTherapistWithAccount(therOkReq);
        assertEquals("u-ther-900", therRes.getUserId());
        assertEquals("meera.nair@clinic.com", therRes.getEmail());
        assertEquals(Boolean.TRUE, therRes.getEnabled());
        assertEquals(VerificationStatus.APPROVED, therRes.getVerificationStatus());
    }

    @Test
    @DisplayName("createDoctor and createTherapist enforce userId uniqueness and matching role")
    void profileCreationEnforcesUserIdUniquenessAndRole() {
        User therapistUser = new User();
        therapistUser.setId("u-wrong-role");
        therapistUser.setRole(Role.THERAPIST);

        DoctorRequest docWrongRole = new DoctorRequest(
                "u-wrong-role", "Wrong Role", "wrong@clinic.com", "9999999999",
                "Spec", "BAMS", 2, "LIC-WR-1", true
        );
        when(userRepository.findById("u-wrong-role")).thenReturn(Optional.of(therapistUser));
        assertThrows(BadRequestException.class, () -> doctorService.createDoctor(docWrongRole));

        TherapistRequest dupTher = new TherapistRequest(
                "u-dup-ther", "Dup Ther", "dupther@clinic.com", "9999999998",
                "Panchakarma", "BPT", 2, "SENIOR", true
        );
        when(therapistRepository.existsByUserId("u-dup-ther")).thenReturn(true);
        assertThrows(BadRequestException.class, () -> therapistService.createTherapist(dupTher));
    }

    @Test
    @DisplayName("Multi-document registration and creation workflows are annotated with @Transactional")
    void multiDocumentWorkflowsDeclareTransactional() throws NoSuchMethodException {
        Method registerMethod = UserServiceImpl.class.getMethod("register", RegisterUserRequest.class);
        Method registerStaffMethod = StaffInvitationServiceImpl.class.getMethod("registerStaff", StaffRegistrationRequest.class);
        Method createDocWithAccountMethod = DoctorServiceImpl.class.getMethod("createDoctorWithAccount", CreateDoctorWithAccountRequest.class);
        Method createTherWithAccountMethod = TherapistServiceImpl.class.getMethod("createTherapistWithAccount", CreateTherapistWithAccountRequest.class);

        assertNotNull(registerMethod.getAnnotation(Transactional.class));
        assertNotNull(registerStaffMethod.getAnnotation(Transactional.class));
        assertNotNull(createDocWithAccountMethod.getAnnotation(Transactional.class));
        assertNotNull(createTherWithAccountMethod.getAnnotation(Transactional.class));
    }
}
