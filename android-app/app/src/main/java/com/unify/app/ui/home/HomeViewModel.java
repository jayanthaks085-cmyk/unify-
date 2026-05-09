package com.unify.app.ui.home;

import androidx.lifecycle.LiveData;
import androidx.lifecycle.MutableLiveData;
import androidx.lifecycle.ViewModel;

import java.util.ArrayList;
import java.util.List;

public class HomeViewModel extends ViewModel {

    private final MutableLiveData<List<Post>> posts;

    public HomeViewModel() {
        posts = new MutableLiveData<>();
        loadPosts();
    }

    public LiveData<List<Post>> getPosts() {
        return posts;
    }

    private void loadPosts() {
        // Simulate loading from Firestore
        List<Post> postList = new ArrayList<>();
        postList.add(new Post("Jayantha KS", "Just launched Unify! #Launch #Unify", "2h ago"));
        postList.add(new Post("Alex Rivera", "Looking for collaborators for a new AI project. #AI #Collaboration", "4h ago"));
        postList.add(new Post("Sarah Chen", "Check out my new article on Material Design 3. #Design #MaterialYou", "6h ago"));
        posts.setValue(postList);
    }
}

class Post {
    public String username;
    public String content;
    public String timestamp;

    public Post(String username, String content, String timestamp) {
        this.username = username;
        this.content = content;
        this.timestamp = timestamp;
    }
}
