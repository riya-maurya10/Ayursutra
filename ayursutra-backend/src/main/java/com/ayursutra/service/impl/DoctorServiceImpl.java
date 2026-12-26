package com.ayursutra.service.impl;

import com.ayursutra.constant.Role;
import com.ayursutra.constant.VerificationStatus;
import com.ayursutra.dto.request.CreateDoctorWithAccountRequest;
import com.ayursutra.dto.request.DoctorRequest;
import com.ayursutra.dto.response.DoctorResponse;
import com.ayursutra.entity.Doctor;
import com.ayursutra.entity.User;
import com.ayursutra.exception.BadRequestException;
import com.ayursutra.mapper.DoctorMapper;
import com.ayursutra.repository.DoctorRepository;
import com.ayursutra.repository.ReceptionistRepository;
import com.ayursutra.repository.TherapistRepository;
import com.ayursutra.repository.UserRepository;
import com.ayursutra.security.UserPrincipal;
import com.ayursutra.service.DoctorService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
public class DoctorServiceImpl implements DoctorService {

    private final DoctorRepository doctorRepository;
    private final UserRepository userRepository;
    private final DoctorMapper doctorMapper;
    private final PasswordEncoder passwordEncoder;
    private final TherapistRepository therapistRepository;
    private final ReceptionistRepository receptionistRepository;

    public DoctorServiceImpl(
            DoctorRepository doctorRepository,
            UserRepository userRepository,
            DoctorMapper doctorMapper) {
        this(doctorRepository, userRepository, doctorMapper, null, null, null);
    }

    @Autowired
    public DoctorServiceImpl(
            DoctorRepository doctorRepository,
            UserRepository userRepository,
            DoctorMapper doctorMapper,
            PasswordEncoder passwordEncoder,
            TherapistRepository therapistRepository,
            ReceptionistRepository receptionistRepository) {
        this.doctorRepository = doctorRepository;
        this.userRepository = userRepository;
        this.doctorMapper = doctorMapper;
        this.passwordEncoder = passwordEncoder;
        this.therapistRepository = therapistRepository;
        this.receptionistRepository = receptionistRepository;
    }

    @Override
    public DoctorResponse createDoctor(DoctorRequest request) {

        String licenseNumber = request.getLicenseNumber() != null ? request.getLicenseNumber().trim() : null;
        if (licenseNumber == null || licenseNumber.isBlank()) {
            throw new BadRequestException("License number is required.");
        }
        if (doctorRepository.existsByLicenseNumber(licenseNumber)) {
            throw new BadRequestException(
                    "Doctor with this license number already exists"
            );
        }

        String normalizedEmail = request.getEmail() != null && !request.getEmail().isBlank()
                ? request.getEmail().trim().toLowerCase(Locale.ROOT)
                : null;
        if (normalizedEmail != null && (doctorRepository.existsByEmailIgnoreCase(normalizedEmail)
                || (therapistRepository != null && therapistRepository.existsByEmailIgnoreCase(normalizedEmail))
                || (receptionistRepository != null && receptionistRepository.existsByEmailIgnoreCase(normalizedEmail)))) {
            throw new BadRequestException("A staff profile already exists with email: " + normalizedEmail);
        }

        if (request.getUserId() != null && !request.getUserId().isBlank()) {
            if (doctorRepository.existsByUserId(request.getUserId())) {
                throw new BadRequestException("A doctor profile already exists for this user.");
            }
            User linkedUser = userRepository.findById(request.getUserId())
                    .orElseThrow(() -> new BadRequestException("User not found for ID: " + request.getUserId()));
            if (linkedUser.getRole() != Role.DOCTOR) {
                throw new BadRequestException("User account must have role DOCTOR.");
            }
        }

        Doctor doctor = doctorMapper.toEntity(request);
        doctor.setLicenseNumber(licenseNumber);
        if (normalizedEmail != null) {
            doctor.setEmail(normalizedEmail);
        }

        Doctor savedDoctor = doctorRepository.save(doctor);

        return doctorMapper.toResponse(savedDoctor);
    }

    @Override
    @Transactional
    public DoctorResponse createDoctorWithAccount(CreateDoctorWithAccountRequest request) {
        if (passwordEncoder == null) {
            throw new IllegalStateException("PasswordEncoder is required to create doctor accounts.");
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase(Locale.ROOT);
        String rawTrimmedEmail = request.getEmail().trim();
        String licenseNumber = request.getLicenseNumber().trim();

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)
                || userRepository.existsByEmail(rawTrimmedEmail)
                || doctorRepository.existsByEmailIgnoreCase(normalizedEmail)
                || (therapistRepository != null && therapistRepository.existsByEmailIgnoreCase(normalizedEmail))
                || (receptionistRepository != null && receptionistRepository.existsByEmailIgnoreCase(normalizedEmail))) {
            throw new BadRequestException("An account or staff profile already exists with email: " + normalizedEmail);
        }

        if (doctorRepository.existsByLicenseNumber(licenseNumber)) {
            throw new BadRequestException("Doctor with this license number already exists");
        }

        User user = new User();
        user.setFullName(request.getFullName().trim());
        user.setEmail(normalizedEmail);
        user.setPhone(request.getPhone().trim());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(Role.DOCTOR);
        user.setClinicId("CLINIC-MAIN");
        user.setEnabled(true);
        user.setVerificationStatus(VerificationStatus.APPROVED);

        User savedUser = userRepository.save(user);

        if (doctorRepository.existsByUserId(savedUser.getId())) {
            throw new BadRequestException("A doctor profile already exists for this user.");
        }

        Doctor doctor = new Doctor();
        doctor.setUserId(savedUser.getId());
        doctor.setFullName(savedUser.getFullName());
        doctor.setEmail(savedUser.getEmail());
        doctor.setPhone(savedUser.getPhone());
        doctor.setSpecialization(request.getSpecialization().trim());
        doctor.setQualification(request.getQualification().trim());
        doctor.setExperienceYears(request.getExperienceYears());
        doctor.setLicenseNumber(licenseNumber);
        doctor.setClinicId(savedUser.getClinicId() != null ? savedUser.getClinicId() : "CLINIC-MAIN");
        doctor.setAvailable(request.isAvailable());

        Doctor savedDoctor = doctorRepository.save(doctor);

        return doctorMapper.toResponse(savedDoctor, savedUser);
    }

    @Override
    public List<DoctorResponse> getAllDoctors() {

        return doctorRepository.findAll()
                .stream()
                .map(doctorMapper::toResponse)
                .toList();
    }

    @Override
    public DoctorResponse getDoctorById(String id) {

        Doctor doctor = doctorRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Doctor not found"));

        return doctorMapper.toResponse(doctor);
    }

    @Override
    public DoctorResponse getMyProfile() {

        Authentication authentication =
                SecurityContextHolder
                        .getContext()
                        .getAuthentication();

        if (authentication == null ||
                !(authentication.getPrincipal() instanceof UserPrincipal)) {

            throw new RuntimeException("User not authenticated");
        }

        UserPrincipal userPrincipal =
                (UserPrincipal) authentication.getPrincipal();

        User user = userRepository.findById(userPrincipal.getUser().getId())
                .orElse(userPrincipal.getUser());

        Doctor doctor = doctorRepository.findByUserId(user.getId())
                .orElseThrow(() ->
                        new RuntimeException(
                                "Doctor profile not found"
                        ));

        return doctorMapper.toResponse(doctor, user);
    }

    @Override
    public DoctorResponse updateMyProfile(com.ayursutra.dto.request.UpdateDoctorProfileRequest request) {
        Authentication authentication =
                SecurityContextHolder
                        .getContext()
                        .getAuthentication();

        if (authentication == null ||
                !(authentication.getPrincipal() instanceof UserPrincipal)) {
            throw new RuntimeException("User not authenticated");
        }

        UserPrincipal userPrincipal =
                (UserPrincipal) authentication.getPrincipal();

        User user = userRepository.findById(userPrincipal.getUser().getId())
                .orElseThrow(() -> new RuntimeException("User not found"));

        Doctor doctor = doctorRepository.findByUserId(user.getId())
                .orElseThrow(() -> new RuntimeException("Doctor profile not found"));

        // Update Doctor role-specific fields
        if (request.getFullName() != null && !request.getFullName().isBlank()) {
            doctor.setFullName(request.getFullName().trim());
            user.setFullName(request.getFullName().trim());
        }
        if (request.getPhone() != null && !request.getPhone().isBlank()) {
            doctor.setPhone(request.getPhone().trim());
            user.setPhone(request.getPhone().trim());
        }
        if (request.getSpecialization() != null) {
            doctor.setSpecialization(request.getSpecialization().trim());
        }
        if (request.getQualification() != null) {
            doctor.setQualification(request.getQualification().trim());
        }
        if (request.getExperienceYears() != null) {
            doctor.setExperienceYears(request.getExperienceYears());
        }
        if (request.getAddress() != null) {
            doctor.setAddress(request.getAddress().trim());
            user.setAddress(request.getAddress().trim());
        }
        if (request.getAvailable() != null) {
            doctor.setAvailable(request.getAvailable());
        }

        // Update User personal fields
        if (request.getGender() != null) {
            user.setGender(request.getGender().trim());
        }
        if (request.getDateOfBirth() != null) {
            user.setDateOfBirth(request.getDateOfBirth());
        }
        if (request.getProfilePictureUrl() != null) {
            user.setProfilePictureUrl(request.getProfilePictureUrl().trim());
        }

        userRepository.save(user);
        Doctor updatedDoctor = doctorRepository.save(doctor);

        return doctorMapper.toResponse(updatedDoctor, user);
    }

    @Override
    public DoctorResponse updateDoctor(
            String id,
            DoctorRequest request) {

        Doctor doctor = doctorRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Doctor not found"));

        doctor.setUserId(request.getUserId());
        doctor.setFullName(request.getFullName());
        doctor.setEmail(request.getEmail());
        doctor.setPhone(request.getPhone());
        doctor.setSpecialization(request.getSpecialization());
        doctor.setQualification(request.getQualification());
        doctor.setExperienceYears(request.getExperienceYears());
        doctor.setLicenseNumber(request.getLicenseNumber());
        doctor.setAvailable(request.isAvailable());

        Doctor updatedDoctor = doctorRepository.save(doctor);

        return doctorMapper.toResponse(updatedDoctor);
    }

    @Override
    public void deleteDoctor(String id) {

        if (!doctorRepository.existsById(id)) {
            throw new RuntimeException("Doctor not found");
        }

        doctorRepository.deleteById(id);
    }
}