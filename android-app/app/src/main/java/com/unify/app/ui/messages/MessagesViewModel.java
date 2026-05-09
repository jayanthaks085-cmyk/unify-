package com.unify.app.ui.messages;

import androidx.lifecycle.LiveData;
import androidx.lifecycle.MutableLiveData;
import androidx.lifecycle.ViewModel;

import java.util.ArrayList;
import java.util.List;

public class MessagesViewModel extends ViewModel {

    private final MutableLiveData<List<Chat>> chats;

    public MessagesViewModel() {
        chats = new MutableLiveData<>();
        loadChats();
    }

    public LiveData<List<Chat>> getChats() {
        return chats;
    }

    private void loadChats() {
        List<Chat> chatList = new ArrayList<>();
        chatList.add(new Chat("Jayantha KS", "Hey, did you check the new project proposal?", "10:45 AM"));
        chatList.add(new Chat("Alex Rivera", "I'll send the designs by tonight.", "Yesterday"));
        chatList.add(new Chat("Sarah Chen", "The meeting is scheduled for 3 PM.", "Monday"));
        chats.setValue(chatList);
    }
}

class Chat {
    public String name;
    public String lastMsg;
    public String time;

    public Chat(String name, String lastMsg, String time) {
        this.name = name;
        this.lastMsg = lastMsg;
        this.time = time;
    }
}
