package com.ayursutra.backend;

import com.ayursutra.constant.Role;
import com.ayursutra.exception.EmailDeliveryException;
import com.ayursutra.service.impl.EmailServiceImpl;
import jakarta.mail.Multipart;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeBodyPart;
import jakarta.mail.internet.MimeMessage;
import jakarta.mail.internet.MimeMultipart;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Properties;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class EmailServiceStaffInvitationTest {

    @Mock
    private JavaMailSender mailSender;

    private EmailServiceImpl emailService;

    @BeforeEach
    void setUp() {
        emailService = new EmailServiceImpl(mailSender);
        ReflectionTestUtils.setField(emailService, "fromAddress", "clinic@ayursutra.com");
        ReflectionTestUtils.setField(emailService, "mailUsername", "clinic@ayursutra.com");
        ReflectionTestUtils.setField(emailService, "mailPassword", "app-password-placeholder");
        ReflectionTestUtils.setField(emailService, "activeProfile", "dev");
    }

    @Test
    @DisplayName("Sends branded HTML + text invitation email for Doctor, Therapist, and Receptionist")
    void sendStaffInvitationEmail_BuildsExpectedSubjectBodyAndUrl() throws Exception {
        Role[] roles = {Role.DOCTOR, Role.THERAPIST, Role.RECEPTIONIST};
        String[] roleLabels = {"Doctor", "Therapist", "Receptionist"};
        String[] recipients = {"doc@example.com", "therapist@example.com", "frontdesk@example.com"};
        String[] names = {"Dr. Ananya Sharma", "Raman Sehrawat", "Priya Nair"};

        when(mailSender.createMimeMessage())
                .thenAnswer(inv -> new MimeMessage(Session.getInstance(new Properties())));

        for (int i = 0; i < roles.length; i++) {
            String url = "http://localhost:5173/staff/register?token=tok-" + i;
            emailService.sendStaffInvitationEmail(recipients[i], names[i], roles[i], url);
        }

        ArgumentCaptor<MimeMessage> captor = ArgumentCaptor.forClass(MimeMessage.class);
        verify(mailSender, times(3)).send(captor.capture());

        var messages = captor.getAllValues();
        for (int i = 0; i < messages.size(); i++) {
            MimeMessage msg = messages.get(i);
            assertEquals("You're Invited to Join AyurSutra", msg.getSubject());
            assertEquals(recipients[i], msg.getAllRecipients()[0].toString());

            String content = extractAllText(msg.getContent());
            assertTrue(content.contains("Dear " + names[i] + ","));
            assertTrue(content.contains("You have been invited to join AyurSutra as a"));
            assertTrue(content.contains(roleLabels[i]));
            assertTrue(content.contains("Please complete your registration by clicking the button below. You will be asked to provide your details and upload the required documents."));
            assertTrue(content.contains("Complete Your Registration"));
            assertTrue(content.contains("http://localhost:5173/staff/register?token=tok-" + i));
            assertTrue(content.contains("Regards,"));
            assertTrue(content.contains("AyurSutra Team"));
            assertTrue(content.contains("#F8F6F0"));
            assertTrue(content.contains("#1F3D2E"));
            assertTrue(content.contains("#A46A4C"));
        }
    }

    @Test
    @DisplayName("Throws EmailDeliveryException when SMTP credentials are missing even in dev profile")
    void sendStaffInvitationEmail_MissingCredentials_ThrowsError() {
        ReflectionTestUtils.setField(emailService, "mailUsername", "");
        ReflectionTestUtils.setField(emailService, "mailPassword", "");

        EmailDeliveryException ex = assertThrows(
                EmailDeliveryException.class,
                () -> emailService.sendStaffInvitationEmail(
                        "doctor@example.com",
                        "Dr. Test",
                        Role.DOCTOR,
                        "http://localhost:5173/staff/register?token=abc"
                )
        );

        assertTrue(ex.getMessage().contains("SMTP credentials"));
        verify(mailSender, never()).send(any(MimeMessage.class));
    }

    @Test
    @DisplayName("Throws EmailDeliveryException when JavaMailSender throws MailException")
    void sendStaffInvitationEmail_SmtpFailure_ThrowsClearException() {
        when(mailSender.createMimeMessage())
                .thenReturn(new MimeMessage(Session.getInstance(new Properties())));
        doThrow(new MailSendException("Connection timed out"))
                .when(mailSender)
                .send(any(MimeMessage.class));

        EmailDeliveryException ex = assertThrows(
                EmailDeliveryException.class,
                () -> emailService.sendStaffInvitationEmail(
                        "therapist@example.com",
                        "Neha Verma",
                        Role.THERAPIST,
                        "http://localhost:5173/staff/register?token=secret-token-xyz"
                )
        );

        assertTrue(ex.getMessage().contains("Failed to send invitation email"));
        assertFalse(ex.getMessage().contains("secret-token-xyz"));
    }

    private String extractAllText(Object content) throws Exception {
        if (content instanceof String s) {
            return s;
        }
        if (content instanceof Multipart multipart) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < multipart.getCount(); i++) {
                var part = multipart.getBodyPart(i);
                if (part instanceof MimeBodyPart bodyPart) {
                    sb.append(extractAllText(bodyPart.getContent())).append("\n");
                }
            }
            return sb.toString();
        }
        if (content instanceof MimeMultipart multipart) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < multipart.getCount(); i++) {
                sb.append(extractAllText(multipart.getBodyPart(i).getContent())).append("\n");
            }
            return sb.toString();
        }
        return String.valueOf(content);
    }
}
