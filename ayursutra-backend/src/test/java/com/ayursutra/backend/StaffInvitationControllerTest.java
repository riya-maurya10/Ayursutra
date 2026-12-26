package com.ayursutra.backend;

import com.ayursutra.config.SecurityConfig;
import com.ayursutra.constant.InvitationStatus;
import com.ayursutra.constant.Role;
import com.ayursutra.controller.StaffInvitationController;
import com.ayursutra.dto.response.StaffInvitationResponse;
import com.ayursutra.exception.EmailDeliveryException;
import com.ayursutra.exception.GlobalExceptionHandler;
import com.ayursutra.security.JwtAuthenticationFilter;
import com.ayursutra.security.JwtService;
import com.ayursutra.security.UserDetailsServiceImpl;
import com.ayursutra.service.StaffInvitationService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({
        StaffInvitationController.class,
        GlobalExceptionHandler.class
})
@Import({SecurityConfig.class, JwtAuthenticationFilter.class})
public class StaffInvitationControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private StaffInvitationService staffInvitationService;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private UserDetailsServiceImpl userDetailsService;

    @Test
    @WithMockUser(username = "admin@ayursutra.com", roles = "ADMIN")
    @DisplayName("POST /api/staff-invitations returns 503 and success=false when EmailDeliveryException occurs")
    void createInvitation_EmailDeliveryFailure_Returns503WithClearMessage() throws Exception {
        when(staffInvitationService.createInvitation(any(), anyString()))
                .thenThrow(new EmailDeliveryException("Failed to send invitation email to doc@example.com."));

        mockMvc.perform(post("/api/staff-invitations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "doc@example.com",
                                  "fullName": "Dr. Test",
                                  "role": "DOCTOR"
                                }
                                """))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Failed to send invitation email to doc@example.com."));
    }

    @Test
    @WithMockUser(username = "admin@ayursutra.com", roles = "ADMIN")
    @DisplayName("POST /api/staff-invitations/{id}/resend returns 503 when SMTP delivery fails")
    void resendInvitation_EmailDeliveryFailure_Returns503() throws Exception {
        when(staffInvitationService.resendInvitation(anyString(), anyString()))
                .thenThrow(new EmailDeliveryException("SMTP credentials are not configured."));

        mockMvc.perform(post("/api/staff-invitations/inv-1/resend"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("SMTP credentials are not configured."));
    }

    @Test
    @WithMockUser(username = "admin@ayursutra.com", roles = "ADMIN")
    @DisplayName("POST /api/staff-invitations/{id}/revoke returns 200 and REVOKED status")
    void revokeInvitation_Returns200() throws Exception {
        StaffInvitationResponse revoked = StaffInvitationResponse.builder()
                .id("inv-1")
                .email("doc@example.com")
                .role(Role.DOCTOR)
                .status(InvitationStatus.REVOKED)
                .build();
        when(staffInvitationService.revokeInvitation("inv-1", "admin@ayursutra.com")).thenReturn(revoked);

        mockMvc.perform(post("/api/staff-invitations/inv-1/revoke"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.status").value("REVOKED"));
    }
}
