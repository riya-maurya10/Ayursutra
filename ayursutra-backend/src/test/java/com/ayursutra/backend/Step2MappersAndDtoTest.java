package com.ayursutra.backend;

import com.ayursutra.constant.Role;
import com.ayursutra.constant.VerificationStatus;
import com.ayursutra.dto.request.CreateDoctorWithAccountRequest;
import com.ayursutra.dto.request.CreateTherapistWithAccountRequest;
import com.ayursutra.dto.response.DoctorResponse;
import com.ayursutra.dto.response.ReceptionistResponse;
import com.ayursutra.dto.response.TherapistResponse;
import com.ayursutra.entity.Doctor;
import com.ayursutra.entity.Receptionist;
import com.ayursutra.entity.Therapist;
import com.ayursutra.entity.User;
import com.ayursutra.exception.GlobalExceptionHandler;
import com.ayursutra.mapper.DoctorMapper;
import com.ayursutra.mapper.ReceptionistMapper;
import com.ayursutra.mapper.TherapistMapper;
import com.ayursutra.util.ApiResponse;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

public class Step2MappersAndDtoTest {

    private DoctorMapper doctorMapper;
    private TherapistMapper therapistMapper;
    private ReceptionistMapper receptionistMapper;
    private GlobalExceptionHandler exceptionHandler;
    private Validator validator;

    @BeforeEach
    void setUp() {
        doctorMapper = new DoctorMapper();
        therapistMapper = new TherapistMapper();
        receptionistMapper = new ReceptionistMapper();
        exceptionHandler = new GlobalExceptionHandler();
        validator = Validation.buildDefaultValidatorFactory().getValidator();
    }

    private User makeUser(Role role, boolean enabled, VerificationStatus status) {
        User u = new User();
        u.setId("u-1");
        u.setFullName("Test User");
        u.setEmail("test@clinic.com");
        u.setPhone("9876543210");
        u.setRole(role);
        u.setEnabled(enabled);
        u.setVerificationStatus(status);
        return u;
    }

    @Test
    @DisplayName("DoctorMapper, TherapistMapper, and ReceptionistMapper populate enabled and verificationStatus accurately")
    void mappersPopulateStatusFieldsAccurately() {
        Doctor doc = new Doctor();
        doc.setId("d-1");
        doc.setUserId("u-1");
        doc.setFullName("Dr. Test");
        doc.setAvailable(true);

        Therapist ther = new Therapist();
        ther.setId("t-1");
        ther.setUserId("u-1");
        ther.setFullName("Ther Test");
        ther.setAvailable(true);

        Receptionist rec = new Receptionist();
        rec.setId("r-1");
        rec.setUserId("u-1");
        rec.setAvailable(true);

        // 1. APPROVED + enabled=false stays distinguishable from PENDING/REJECTED/SUSPENDED/null
        User disabledApproved = makeUser(Role.DOCTOR, false, VerificationStatus.APPROVED);
        DoctorResponse docResOff = doctorMapper.toResponse(doc, disabledApproved);
        assertEquals(Boolean.FALSE, docResOff.getEnabled());
        assertEquals(VerificationStatus.APPROVED, docResOff.getVerificationStatus());

        // 2. Disabled legacy (verificationStatus=null, enabled=false) remains null (not APPROVED)
        User disabledLegacy = makeUser(Role.THERAPIST, false, null);
        TherapistResponse therLegacyRes = therapistMapper.toResponse(ther, disabledLegacy);
        assertEquals(Boolean.FALSE, therLegacyRes.getEnabled());
        assertNull(therLegacyRes.getVerificationStatus());

        ReceptionistResponse recLegacyRes = receptionistMapper.toResponse(rec, disabledLegacy);
        assertEquals(Boolean.FALSE, recLegacyRes.getEnabled());
        assertNull(recLegacyRes.getVerificationStatus());
        // Verify fallback fullName/phone from user when blank on Receptionist
        assertEquals("Test User", recLegacyRes.getFullName());
        assertEquals("9876543210", recLegacyRes.getPhone());

        // 3. Explicit PENDING_VERIFICATION, REJECTED, SUSPENDED preserved verbatim
        for (VerificationStatus st : Set.of(
                VerificationStatus.PENDING_VERIFICATION,
                VerificationStatus.REJECTED,
                VerificationStatus.SUSPENDED
        )) {
            User u = makeUser(Role.DOCTOR, false, st);
            assertEquals(st, doctorMapper.toResponse(doc, u).getVerificationStatus());
            assertEquals(st, therapistMapper.toResponse(ther, u).getVerificationStatus());
            assertEquals(st, receptionistMapper.toResponse(rec, u).getVerificationStatus());
        }

        // 4. Null User leaves enabled and verificationStatus null without NPE
        DoctorResponse docNoUser = doctorMapper.toResponse(doc);
        TherapistResponse therNoUser = therapistMapper.toResponse(ther);
        ReceptionistResponse recNoUser = receptionistMapper.toResponse(rec);
        assertNull(docNoUser.getEnabled());
        assertNull(docNoUser.getVerificationStatus());
        assertNull(therNoUser.getEnabled());
        assertNull(therNoUser.getVerificationStatus());
        assertNull(recNoUser.getEnabled());
        assertNull(recNoUser.getVerificationStatus());
    }

    @Test
    @DisplayName("CreateDoctorWithAccountRequest and CreateTherapistWithAccountRequest validate required fields")
    void atomicRequestDtosValidation() {
        CreateDoctorWithAccountRequest validDoc = new CreateDoctorWithAccountRequest(
                "Dr. Valid", "doc@clinic.com", "Secret@123", "9876543210",
                "Kayachikitsa", "BAMS", 5, "AYUR-101", true
        );
        assertTrue(validator.validate(validDoc).isEmpty());

        CreateDoctorWithAccountRequest invalidDoc = new CreateDoctorWithAccountRequest();
        invalidDoc.setEmail("bad-email");
        invalidDoc.setExperienceYears(-1);
        Set<ConstraintViolation<CreateDoctorWithAccountRequest>> docViolations = validator.validate(invalidDoc);
        assertFalse(docViolations.isEmpty());

        CreateTherapistWithAccountRequest validTher = new CreateTherapistWithAccountRequest(
                "Ther Valid", "ther@clinic.com", "Secret@123", "9876543210",
                "Panchakarma", "BPT", 3, "SENIOR", true
        );
        assertTrue(validator.validate(validTher).isEmpty());

        CreateTherapistWithAccountRequest invalidTher = new CreateTherapistWithAccountRequest();
        invalidTher.setEmail("invalid");
        invalidTher.setExperienceYears(-2);
        Set<ConstraintViolation<CreateTherapistWithAccountRequest>> therViolations = validator.validate(invalidTher);
        assertFalse(therViolations.isEmpty());
    }

    @Test
    @DisplayName("GlobalExceptionHandler maps DuplicateKeyException to HTTP 409 CONFLICT without leaking raw internals")
    void duplicateKeyExceptionMapsToConflict() {
        DuplicateKeyException ex = new DuplicateKeyException("E11000 duplicate key error collection: ayursutra.users index: email_1");
        ResponseEntity<ApiResponse<Object>> response = exceptionHandler.handleDuplicateKeyException(ex);

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertNotNull(response.getBody());
        assertFalse(response.getBody().isSuccess());
        assertFalse(response.getBody().getMessage().contains("E11000"));
        assertFalse(response.getBody().getMessage().contains("ayursutra.users"));
    }
}
