package com.ayursutra.backend;

import com.ayursutra.config.SecurityConfig;
import com.ayursutra.constant.NotificationType;
import com.ayursutra.constant.Role;
import com.ayursutra.constant.VerificationStatus;
import com.ayursutra.controller.AuthController;
import com.ayursutra.controller.UserController;
import com.ayursutra.dto.request.RegisterUserRequest;
import com.ayursutra.dto.response.UserResponse;
import com.ayursutra.entity.Receptionist;
import com.ayursutra.entity.User;
import com.ayursutra.exception.GlobalExceptionHandler;
import com.ayursutra.mapper.UserMapper;
import com.ayursutra.repository.DoctorRepository;
import com.ayursutra.repository.PatientRepository;
import com.ayursutra.repository.ReceptionistRepository;
import com.ayursutra.repository.TherapistRepository;
import com.ayursutra.repository.UserRepository;
import com.ayursutra.security.JwtAuthenticationFilter;
import com.ayursutra.security.JwtService;
import com.ayursutra.security.UserDetailsServiceImpl;
import com.ayursutra.service.AuditService;
import com.ayursutra.service.AuthenticationService;
import com.ayursutra.service.NotificationService;
import com.ayursutra.service.UserService;
import com.ayursutra.service.impl.UserServiceImpl;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({
        AuthController.class,
        UserController.class,
        GlobalExceptionHandler.class
})
@Import({SecurityConfig.class, JwtAuthenticationFilter.class})
public class RegistrationAuthorizationSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuthenticationService authenticationService;
    @MockitoBean
    private UserService userService;
    @MockitoBean
    private AuditService auditService;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private UserDetailsServiceImpl userDetailsService;

    private UserRepository userRepository;
    private DoctorRepository doctorRepository;
    private TherapistRepository therapistRepository;
    private ReceptionistRepository receptionistRepository;
    private PatientRepository patientRepository;
    private PasswordEncoder passwordEncoder;
    private NotificationService notificationService;
    private UserServiceImpl realUserService;

    @BeforeEach
    void initServiceUnderTest() {
        userRepository = Mockito.mock(UserRepository.class);
        doctorRepository = Mockito.mock(DoctorRepository.class);
        therapistRepository = Mockito.mock(TherapistRepository.class);
        receptionistRepository = Mockito.mock(ReceptionistRepository.class);
        patientRepository = Mockito.mock(PatientRepository.class);
        passwordEncoder = Mockito.mock(PasswordEncoder.class);
        notificationService = Mockito.mock(NotificationService.class);

        realUserService = new UserServiceImpl(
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

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    private String registrationPayload(String email, String roleJsonValue) {
        String roleField = roleJsonValue != null ? ",\"role\":\"" + roleJsonValue + "\"" : "";
        return "{\"fullName\":\"Test User\",\"email\":\"" + email + "\",\"password\":\"Secret@123\",\"phone\":\"9876543210\"" + roleField + "}";
    }

    // =========================================================================
    // 1. WebMvc HTTP Layer Authorization Tests
    // =========================================================================

    @Test
    @DisplayName("Public POST /api/auth/register rejects ADMIN, DOCTOR, THERAPIST, and RECEPTIONIST with 403 and never invokes userService.register")
    void publicRegisterRejectsPrivilegedAndStaffRoles() throws Exception {
        for (String role : List.of("ADMIN", "DOCTOR", "THERAPIST", "RECEPTIONIST")) {
            mockMvc.perform(post("/api/auth/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(registrationPayload(role.toLowerCase() + "@clinic.com", role)))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.success").value(false));
        }

        verify(userService, never()).register(any());
    }

    @Test
    @DisplayName("Public POST /api/auth/register succeeds for PATIENT and defaults omitted role to PATIENT")
    void publicRegisterAllowsPatient() throws Exception {
        UserResponse patResp = new UserResponse(
                "pat-1", "Test User", "pat@clinic.com", "9876543210", Role.PATIENT, true, VerificationStatus.APPROVED
        );
        when(userService.register(any(RegisterUserRequest.class))).thenReturn(patResp);

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationPayload("pat@clinic.com", "PATIENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.role").value("PATIENT"));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationPayload("pat2@clinic.com", null)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }

    @Test
    @DisplayName("POST /api/users/register rejects unauthenticated requests")
    void usersRegisterRejectsUnauthenticated() throws Exception {
        mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationPayload("doc@clinic.com", "DOCTOR")))
                .andExpect(status().isForbidden());

        verify(userService, never()).register(any());
    }

    @Test
    @WithMockUser(username = "patient@clinic.com", roles = "PATIENT")
    @DisplayName("POST /api/users/register rejects non-Admin authenticated users (PATIENT) with 403")
    void usersRegisterRejectsPatientRole() throws Exception {
        mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationPayload("doc@clinic.com", "DOCTOR")))
                .andExpect(status().isForbidden());

        verify(userService, never()).register(any());
    }

    @Test
    @WithMockUser(username = "doctor@clinic.com", roles = "DOCTOR")
    @DisplayName("POST /api/users/register rejects non-Admin staff users (DOCTOR) with 403")
    void usersRegisterRejectsDoctorRole() throws Exception {
        mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationPayload("rec@clinic.com", "RECEPTIONIST")))
                .andExpect(status().isForbidden());

        verify(userService, never()).register(any());
    }

    @Test
    @WithMockUser(username = "admin@clinic.com", roles = "ADMIN")
    @DisplayName("POST /api/users/register allows authenticated ADMIN to register staff")
    void usersRegisterAllowsAdmin() throws Exception {
        UserResponse recResp = new UserResponse(
                "rec-1", "Front Desk", "rec@clinic.com", "9876543210", Role.RECEPTIONIST, true, VerificationStatus.APPROVED
        );
        when(userService.register(any(RegisterUserRequest.class))).thenReturn(recResp);

        mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationPayload("rec@clinic.com", "RECEPTIONIST")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.role").value("RECEPTIONIST"));
    }

    // =========================================================================
    // 2. Service-Level Authorization & Preservation Tests (UserServiceImpl)
    // =========================================================================

    @Test
    @DisplayName("UserServiceImpl.register rejects unauthenticated and non-Admin staff/ADMIN role creation")
    void serviceRegisterRejectsUnauthorizedNonPatientRoles() {
        for (Role role : List.of(Role.ADMIN, Role.DOCTOR, Role.THERAPIST, Role.RECEPTIONIST)) {
            RegisterUserRequest req = new RegisterUserRequest();
            req.setFullName("Unauthorized " + role);
            req.setEmail(role.name().toLowerCase() + "@clinic.com");
            req.setPhone("9876543210");
            req.setPassword("Secret@123");
            req.setRole(role);

            // Unauthenticated
            SecurityContextHolder.clearContext();
            assertThrows(AccessDeniedException.class, () -> realUserService.register(req));

            // Authenticated non-admin (PATIENT, THERAPIST, DOCTOR, RECEPTIONIST)
            for (String nonAdminAuth : List.of("ROLE_PATIENT", "ROLE_DOCTOR", "ROLE_THERAPIST", "ROLE_RECEPTIONIST")) {
                SecurityContextHolder.getContext().setAuthentication(
                        new UsernamePasswordAuthenticationToken(
                                "caller@clinic.com",
                                "N/A",
                                List.of(new SimpleGrantedAuthority(nonAdminAuth))
                        )
                );
                assertThrows(AccessDeniedException.class, () -> realUserService.register(req));
            }
        }

        verify(userRepository, never()).save(any(User.class));
        verify(receptionistRepository, never()).save(any(Receptionist.class));
    }

    @Test
    @DisplayName("UserServiceImpl.register allows public PATIENT registration and authenticated ADMIN staff creation")
    void serviceRegisterPreservesPatientAndAdminFlows() {
        when(passwordEncoder.encode("Secret@123")).thenReturn("ENC");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId("u-" + u.getRole().name().toLowerCase());
            return u;
        });

        // Public PATIENT registration succeeds without auth context
        SecurityContextHolder.clearContext();
        RegisterUserRequest patReq = new RegisterUserRequest();
        patReq.setFullName("Public Patient");
        patReq.setEmail("  Patient@Clinic.COM ");
        patReq.setPhone("9876543210");
        patReq.setPassword("Secret@123");
        patReq.setRole(Role.PATIENT);

        UserResponse patRes = realUserService.register(patReq);
        assertEquals(Role.PATIENT, patRes.getRole());
        assertEquals("patient@clinic.com", patRes.getEmail());
        assertEquals(VerificationStatus.APPROVED, patRes.getVerificationStatus());
        verify(notificationService, times(2)).sendNotificationToRole(
                any(Role.class), anyString(), anyString(), eq(NotificationType.PATIENT_REGISTRATION), anyString());
        verify(receptionistRepository, never()).save(any(Receptionist.class));

        // Admin creates DOCTOR and RECEPTIONIST accounts
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        "admin@clinic.com",
                        "N/A",
                        List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))
                )
        );
        for (Role staffRole : List.of(Role.DOCTOR, Role.THERAPIST, Role.RECEPTIONIST)) {
            RegisterUserRequest staffReq = new RegisterUserRequest();
            staffReq.setFullName("Admin Created " + staffRole);
            staffReq.setEmail("admin." + staffRole.name().toLowerCase() + "@clinic.com");
            staffReq.setPhone("9876543219");
            staffReq.setPassword("Secret@123");
            staffReq.setRole(staffRole);

            UserResponse staffRes = realUserService.register(staffReq);
            assertEquals(staffRole, staffRes.getRole());
            assertTrue(staffRes.isEnabled());
            assertEquals(VerificationStatus.APPROVED, staffRes.getVerificationStatus());
        }

        verify(receptionistRepository, times(1)).save(any(Receptionist.class));
    }
}
