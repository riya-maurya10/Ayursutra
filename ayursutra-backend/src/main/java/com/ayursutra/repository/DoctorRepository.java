package com.ayursutra.repository;

import com.ayursutra.entity.Doctor;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface DoctorRepository extends MongoRepository<Doctor, String> {

    Optional<Doctor> findByEmail(String email);

    Optional<Doctor> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    Optional<Doctor> findByUserId(String userId);

    boolean existsByUserId(String userId);

    java.util.List<Doctor> findByClinicId(String clinicId);

    boolean existsByLicenseNumber(String licenseNumber);
}