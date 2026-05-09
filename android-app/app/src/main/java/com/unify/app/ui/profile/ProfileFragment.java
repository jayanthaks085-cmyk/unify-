package com.unify.app.ui.profile;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.fragment.app.Fragment;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.FirebaseFirestore;
import com.unify.app.databinding.FragmentProfileBinding;

public class ProfileFragment extends Fragment {

    private FragmentProfileBinding binding;
    private FirebaseAuth mAuth;
    private FirebaseFirestore mFirestore;

    public View onCreateView(@NonNull LayoutInflater inflater,
                             ViewGroup container, Bundle savedInstanceState) {
        binding = FragmentProfileBinding.inflate(inflater, container, false);
        
        mAuth = FirebaseAuth.getInstance();
        mFirestore = FirebaseFirestore.getInstance();

        binding.btnSwitchRole.setOnClickListener(v -> toggleUserRole());

        loadUserProfile();

        return binding.getRoot();
    }

    private void loadUserProfile() {
        FirebaseUser user = mAuth.getCurrentUser();
        if (user != null) {
            mFirestore.collection("users").document(user.getUid())
                    .get()
                    .addOnSuccessListener(documentSnapshot -> {
                        if (documentSnapshot.exists()) {
                            String role = documentSnapshot.getString("role");
                            if (role == null) role = "student";
                            binding.tvProfileInfo.setText(String.format("Role: %s", role.toUpperCase()));
                        }
                    });
        }
    }

    private void toggleUserRole() {
        FirebaseUser user = mAuth.getCurrentUser();
        if (user == null) return;

        DocumentReference userRef = mFirestore.collection("users").document(user.getUid());
        
        userRef.get().addOnSuccessListener(documentSnapshot -> {
            if (documentSnapshot.exists()) {
                String currentRole = documentSnapshot.getString("role");
                String newRole = "professor".equals(currentRole) ? "student" : "professor";

                userRef.update("role", newRole)
                        .addOnSuccessListener(aVoid -> {
                            Toast.makeText(getContext(), "Role switched to " + newRole, Toast.LENGTH_SHORT).show();
                            binding.tvProfileInfo.setText(String.format("Role: %s", newRole.toUpperCase()));
                        })
                        .addOnFailureListener(e -> {
                            Toast.makeText(getContext(), "Failed to switch role", Toast.LENGTH_SHORT).show();
                        });
            }
        });
    }

    @Override
    public void onDestroyView() {
        super.onDestroyView();
        binding = null;
    }
}
