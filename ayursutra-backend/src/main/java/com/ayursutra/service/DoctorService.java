package com.ayursutra.service;

import com.ayursutra.dto.request.CreateDoctorWithAccountRequest;
import com.ayursutra.dto.request.DoctorRequest;
import com.ayursutra.dto.response.DoctorResponse;

import java.util.List;

public interface DoctorService {

    DoctorResponse createDoctor(DoctorRequest request);

    DoctorResponse createDoctorWithAccount(CreateDoctorWithAccountRequest request);

    List<DoctorResponse> getAllDoctors();

    DoctorResponse getDoctorById(String id);

    DoctorResponse getMyProfile();

    DoctorResponse updateMyProfile(com.ayursutra.dto.request.UpdateDoctorProfileRequest request);

    DoctorResponse updateDoctor(String id, DoctorRequest request);

    void deleteDoctor(String id);
}