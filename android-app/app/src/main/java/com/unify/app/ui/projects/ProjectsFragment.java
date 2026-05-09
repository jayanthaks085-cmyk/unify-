package com.unify.app.ui.projects;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;

import androidx.annotation.NonNull;
import androidx.fragment.app.Fragment;
import androidx.lifecycle.ViewModelProvider;
import androidx.recyclerview.widget.LinearLayoutManager;

import com.unify.app.databinding.FragmentProjectsBinding;

public class ProjectsFragment extends Fragment {

    private FragmentProjectsBinding binding;
    private ProjectsViewModel projectsViewModel;

    public View onCreateView(@NonNull LayoutInflater inflater,
                             ViewGroup container, Bundle savedInstanceState) {
        binding = FragmentProjectsBinding.inflate(inflater, container, false);
        projectsViewModel = new ViewModelProvider(this).get(ProjectsViewModel.class);

        binding.rvProjects.setLayoutManager(new LinearLayoutManager(getContext()));
        projectsViewModel.getProjects().observe(getViewLifecycleOwner(), projects -> {
            binding.rvProjects.setAdapter(new ProjectsAdapter(projects));
        });

        binding.fabCreateProject.setOnClickListener(v -> {
            new CreateProjectBottomSheet().show(getChildFragmentManager(), "CreateProject");
        });

        return binding.getRoot();
    }

    @Override
    public void onDestroyView() {
        super.onDestroyView();
        binding = null;
    }
}
