package com.unify.app.ui.projects;

import androidx.lifecycle.LiveData;
import androidx.lifecycle.MutableLiveData;
import androidx.lifecycle.ViewModel;

import java.util.ArrayList;
import java.util.List;

public class ProjectsViewModel extends ViewModel {

    private final MutableLiveData<List<Project>> projects;

    public ProjectsViewModel() {
        projects = new MutableLiveData<>();
        loadProjects();
    }

    public LiveData<List<Project>> getProjects() {
        return projects;
    }

    private void loadProjects() {
        List<Project> projectList = new ArrayList<>();
        projectList.add(new Project("AI Study Assistant", "Building a smart assistant for students.", "2 members needed"));
        projectList.add(new Project("Campus Marketplace", "A platform to buy and sell used books.", "3 members needed"));
        projectList.add(new Project("Eco-Track App", "Track your carbon footprint on campus.", "1 member needed"));
        projects.setValue(projectList);
    }
}

class Project {
    public String title;
    public String description;
    public String membersNeeded;

    public Project(String title, String description, String membersNeeded) {
        this.title = title;
        this.description = description;
        this.membersNeeded = membersNeeded;
    }
}
