import React, { useState, useEffect, useRef } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import { auth } from "../services/firebase";
import { messagesAPI } from "../services/api";
import { connectSocket, disconnectSocket, joinConversation, leaveConversation, sendMessage as socketSend, onNewMessage } from "../services/socket";

export default function ChatScreen({ route, navigation }) {
  const conv = route?.params?.conv || { id: null, name: "Chat" };
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef();

  useEffect(() => {
    let cleanup = () => {};

    const init = async () => {
      if (conv.id) {
        try {
          const res = await messagesAPI.getMessages(conv.id);
          const data = res.data?.messages || res.data || [];
          setMessages(Array.isArray(data) ? data.map(normalizeMessage) : []);
        } catch {}
      }
      setLoading(false);

      const user = auth.currentUser;
      if (user && conv.id) {
        const token = await user.getIdToken();
        await connectSocket(token);
        joinConversation(conv.id);
        cleanup = onNewMessage((msg) => {
          setMessages(prev => [...prev, normalizeMessage(msg)]);
        });
      }
    };

    init();

    return () => {
      cleanup();
      if (conv.id) leaveConversation(conv.id);
    };
  }, [conv.id]);

  useEffect(() => {
    if (scrollRef.current && messages.length > 0) {
      scrollRef.current.scrollToEnd({ animated: true });
    }
  }, [messages]);

  const normalizeMessage = (m) => ({
    id: m.id || m._id || Date.now(),
    text: m.body || m.text || m.content || "",
    me: m.sender_id === auth.currentUser?.uid || m.is_mine || false,
    time: m.created_at
      ? new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  });

  const send = () => {
    if (!text.trim()) return;
    const body = text.trim();
    setText("");
    const optimistic = { id: Date.now(), text: body, me: true, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) };
    setMessages(prev => [...prev, optimistic]);

    if (conv.id) {
      socketSend(conv.id, body);
    }
  };

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation?.goBack()} style={s.back}>
          <Text style={s.backText}>← Back</Text>
        </TouchableOpacity>
        <View style={s.avatar}><Text style={s.avatarText}>{conv.name[0]}</Text></View>
        <Text style={s.name}>{conv.name}</Text>
      </View>

      {loading ? (
        <View style={s.center}><ActivityIndicator color="#7B9FFF" /></View>
      ) : (
        <ScrollView ref={scrollRef} style={s.messages} contentContainerStyle={{ padding: 16 }}>
          {messages.length === 0 && (
            <Text style={s.emptyText}>No messages yet. Say hi! 👋</Text>
          )}
          {messages.map(m => (
            <View key={m.id} style={[s.bubble, m.me ? s.me : s.them]}>
              <Text style={s.msgText}>{m.text}</Text>
              <Text style={s.time}>{m.time}</Text>
            </View>
          ))}
        </ScrollView>
      )}

      <View style={s.inputRow}>
        <TextInput
          style={s.input}
          placeholder="Type a message..."
          placeholderTextColor="#888"
          value={text}
          onChangeText={setText}
          onSubmitEditing={send}
          returnKeyType="send"
        />
        <TouchableOpacity style={[s.sendBtn, !text.trim() && s.sendBtnDisabled]} onPress={send} disabled={!text.trim()}>
          <Text style={s.sendText}>Send</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0D0B1E" },
  header: { flexDirection: "row", alignItems: "center", padding: 16, paddingTop: 50, backgroundColor: "#1A1735", gap: 10 },
  back: { marginRight: 4 },
  backText: { color: "#7B9FFF", fontSize: 15 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#7B9FFF", justifyContent: "center", alignItems: "center" },
  avatarText: { color: "#fff", fontWeight: "800" },
  name: { color: "#fff", fontWeight: "800", fontSize: 16 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  messages: { flex: 1 },
  emptyText: { color: "#A0A0B0", textAlign: "center", marginTop: 40, fontSize: 14 },
  bubble: { maxWidth: "75%", padding: 12, borderRadius: 16, marginBottom: 8 },
  me: { backgroundColor: "#7B9FFF", alignSelf: "flex-end", borderBottomRightRadius: 4 },
  them: { backgroundColor: "#1A1735", alignSelf: "flex-start", borderBottomLeftRadius: 4 },
  msgText: { color: "#fff", fontSize: 14, lineHeight: 20 },
  time: { color: "rgba(255,255,255,0.6)", fontSize: 10, marginTop: 4, textAlign: "right" },
  inputRow: { flexDirection: "row", padding: 12, gap: 8, backgroundColor: "#1A1735" },
  input: { flex: 1, backgroundColor: "#0D0B1E", color: "#fff", padding: 12, borderRadius: 12 },
  sendBtn: { backgroundColor: "#7B9FFF", padding: 12, borderRadius: 12, justifyContent: "center" },
  sendBtnDisabled: { opacity: 0.4 },
  sendText: { color: "#fff", fontWeight: "800" },
});
