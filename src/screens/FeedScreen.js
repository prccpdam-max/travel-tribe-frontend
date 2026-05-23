import React, { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Image, TextInput, Modal, ActivityIndicator, RefreshControl, Platform } from "react-native";
import { auth } from "../services/firebase";
import { postsAPI } from "../services/api";

export default function FeedScreen() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showComments, setShowComments] = useState(null);
  const [postComments, setPostComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");
  const [imgUrl, setImgUrl] = useState("");
  const [comment, setComment] = useState("");
  const [posting, setPosting] = useState(false);

  const fetchPosts = useCallback(async () => {
    try {
      setError(null);
      const res = await postsAPI.getFeed();
      const data = res.data?.posts || res.data || [];
      setPosts(Array.isArray(data) ? data.map(normalizePost) : []);
    } catch (e) {
      setError("Could not load posts. Pull to refresh.");
    }
  }, []);

  useEffect(() => {
    fetchPosts().finally(() => setLoading(false));
  }, [fetchPosts]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchPosts();
    setRefreshing(false);
  };

  const normalizePost = (p) => ({
    id: p.id || p._id,
    username: p.user?.username || p.username || p.user?.display_name || "Traveler",
    location: p.location || p.place_name || "",
    img: p.image_url || p.images?.[0] || `https://picsum.photos/400/300?random=${p.id}`,
    likes_count: p.likes_count ?? p.likesCount ?? 0,
    comments_count: p.comments_count ?? p.commentsCount ?? 0,
    caption: p.caption || p.content || "",
    liked: p.is_liked ?? p.liked ?? false,
    saved: p.is_saved ?? p.saved ?? false,
  });

  const handleLike = async (id) => {
    setPosts(prev => prev.map(p => p.id === id
      ? { ...p, liked: !p.liked, likes_count: p.liked ? p.likes_count - 1 : p.likes_count + 1 }
      : p
    ));
    try {
      await postsAPI.toggleLike(id);
    } catch {
      setPosts(prev => prev.map(p => p.id === id
        ? { ...p, liked: !p.liked, likes_count: p.liked ? p.likes_count - 1 : p.likes_count + 1 }
        : p
      ));
    }
  };

  const handleSave = async (id) => {
    setPosts(prev => prev.map(p => p.id === id ? { ...p, saved: !p.saved } : p));
    try {
      await postsAPI.toggleSave(id);
    } catch {
      setPosts(prev => prev.map(p => p.id === id ? { ...p, saved: !p.saved } : p));
    }
  };

  const openComments = async (id) => {
    setShowComments(id);
    setLoadingComments(true);
    try {
      const res = await postsAPI.getComments(id);
      const data = res.data?.comments || res.data || [];
      setPostComments(Array.isArray(data) ? data : []);
    } catch {
      setPostComments([]);
    }
    setLoadingComments(false);
  };

  const handleComment = async () => {
    if (!comment.trim() || !showComments) return;
    const text = comment.trim();
    setComment("");
    const tempComment = { id: Date.now(), body: text, user: { username: auth.currentUser?.email?.split("@")[0] || "You" } };
    setPostComments(c => [...c, tempComment]);
    setPosts(prev => prev.map(p => p.id === showComments ? { ...p, comments_count: p.comments_count + 1 } : p));
    try {
      await postsAPI.addComment(showComments, { body: text });
    } catch {}
  };

  const handlePost = async () => {
    if (!caption.trim()) return;
    setPosting(true);
    try {
      const payload = { caption, location: location || undefined, image_url: imgUrl || undefined };
      const res = await postsAPI.createPost(payload);
      const newPost = normalizePost(res.data?.post || res.data || {
        id: Date.now().toString(),
        username: auth.currentUser?.email?.split("@")[0] || "You",
        location,
        img: imgUrl || `https://picsum.photos/400/300?random=${Date.now()}`,
        likes_count: 0, comments_count: 0, caption, liked: false, saved: false,
      });
      setPosts(prev => [newPost, ...prev]);
    } catch {}
    setCaption(""); setLocation(""); setImgUrl(""); setShowCreate(false); setPosting(false);
  };

  const STORIES = ["You", "Sarah", "Mike", "Ana", "Tom", "Lisa", "John"];
  const STORY_IMGS = ["➕", "🌅", "🍜", "🌴", "🏔", "🏖", "🎭"];

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.logo}>✈ Travel Tribe</Text>
        <TouchableOpacity style={s.postBtn} onPress={() => setShowCreate(true)}>
          <Text style={s.postBtnText}>+ Share</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={s.center}><ActivityIndicator color="#7B9FFF" size="large" /></View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#7B9FFF" />}
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.storiesRow}>
            {STORIES.map((name, i) => (
              <View key={i} style={s.storyWrap}>
                <View style={[s.storyRing, i === 0 && s.addStory]}>
                  <Text style={s.storyEmoji}>{STORY_IMGS[i]}</Text>
                </View>
                <Text style={s.storyName}>{name}</Text>
              </View>
            ))}
          </ScrollView>

          {error && (
            <View style={s.errorBox}>
              <Text style={s.errorText}>{error}</Text>
            </View>
          )}

          {posts.length === 0 && !error && (
            <View style={s.center}>
              <Text style={s.emptyText}>No posts yet. Be the first to share! ✈</Text>
            </View>
          )}

          {posts.map(p => (
            <View key={p.id} style={s.card}>
              <View style={s.cardHeader}>
                <View style={s.avatar}><Text style={s.avatarText}>{(p.username || "?")[0].toUpperCase()}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.username}>{p.username}</Text>
                  {!!p.location && <Text style={s.location}>📍 {p.location}</Text>}
                </View>
                <Text style={s.more}>•••</Text>
              </View>

              {!!p.img && <Image source={{ uri: p.img }} style={s.postImg} />}

              <View style={s.actions}>
                <TouchableOpacity style={s.actionItem} onPress={() => handleLike(p.id)}>
                  <Text style={s.actionIcon}>{p.liked ? "❤️" : "🤍"}</Text>
                  <Text style={[s.actionCount, p.liked && s.likedCount]}>{p.likes_count}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.actionItem} onPress={() => openComments(p.id)}>
                  <Text style={s.actionIcon}>💬</Text>
                  <Text style={s.actionCount}>{p.comments_count}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.actionItem} onPress={() => handleSave(p.id)}>
                  <Text style={s.actionIcon}>{p.saved ? "🔖" : "🏷️"}</Text>
                  <Text style={[s.actionCount, p.saved && s.savedCount]}>{p.saved ? "Saved" : "Save"}</Text>
                </TouchableOpacity>
              </View>

              <View style={s.captionWrap}>
                <Text style={s.captionUsername}>{p.username} </Text>
                <Text style={s.captionText}>{p.caption}</Text>
              </View>
              {p.comments_count > 0 && (
                <TouchableOpacity onPress={() => openComments(p.id)}>
                  <Text style={s.viewComments}>View all {p.comments_count} comments</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </ScrollView>
      )}

      <Modal visible={showCreate} transparent animationType="slide">
        <View style={s.overlay}>
          <View style={s.modal}>
            <View style={s.modalHandle} />
            <Text style={s.modalTitle}>Share Your Journey ✈</Text>
            <TextInput style={s.modalInput} placeholder="What are you exploring?" placeholderTextColor="#555" value={caption} onChangeText={setCaption} multiline />
            <TextInput style={s.modalInput} placeholder="📍 Location" placeholderTextColor="#555" value={location} onChangeText={setLocation} />
            <TextInput style={s.modalInput} placeholder="🖼 Image URL (optional)" placeholderTextColor="#555" value={imgUrl} onChangeText={setImgUrl} />
            {!!imgUrl && <Image source={{ uri: imgUrl }} style={s.preview} />}
            <TouchableOpacity style={[s.shareBtn, posting && { opacity: 0.6 }]} onPress={handlePost} disabled={posting}>
              {posting ? <ActivityIndicator color="#fff" /> : <Text style={s.shareBtnText}>Share Post 🚀</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowCreate(false)}>
              <Text style={s.cancel}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={!!showComments} transparent animationType="slide">
        <View style={s.overlay}>
          <View style={s.modal}>
            <View style={s.modalHandle} />
            <Text style={s.modalTitle}>Comments</Text>
            <ScrollView style={{ maxHeight: 250, marginBottom: 12 }}>
              {loadingComments ? (
                <ActivityIndicator color="#7B9FFF" style={{ margin: 20 }} />
              ) : postComments.length === 0 ? (
                <Text style={s.noComments}>No comments yet. Be first!</Text>
              ) : (
                postComments.map((c, i) => (
                  <View key={c.id || i} style={s.commentRow}>
                    <View style={s.commentAvatar}><Text style={s.commentAvatarText}>{(c.user?.username || "U")[0].toUpperCase()}</Text></View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.commentUsername}>{c.user?.username || "User"}</Text>
                      <Text style={s.commentText}>{c.body || c.text || c.content}</Text>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
            <View style={s.commentInput}>
              <TextInput style={s.commentBox} placeholder="Add a comment..." placeholderTextColor="#555" value={comment} onChangeText={setComment} onSubmitEditing={handleComment} />
              <TouchableOpacity style={s.sendBtn} onPress={handleComment}>
                <Text style={s.sendText}>Send</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => { setShowComments(null); setComment(""); setPostComments([]); }}>
              <Text style={s.cancel}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0D0B1E" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingTop: 50, paddingBottom: 12 },
  logo: { color: "#7B9FFF", fontSize: 20, fontWeight: "900" },
  postBtn: { backgroundColor: "#7B9FFF", paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20 },
  postBtnText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 40 },
  emptyText: { color: "#A0A0B0", fontSize: 15, textAlign: "center" },
  errorBox: { margin: 16, padding: 14, backgroundColor: "#2A1535", borderRadius: 12 },
  errorText: { color: "#FF6B8A", textAlign: "center", fontSize: 13 },
  storiesRow: { paddingLeft: 16, paddingVertical: 12, marginBottom: 4 },
  storyWrap: { alignItems: "center", marginRight: 16 },
  storyRing: { width: 64, height: 64, borderRadius: 32, borderWidth: 2.5, borderColor: "#C084FC", justifyContent: "center", alignItems: "center", backgroundColor: "#1A1735", marginBottom: 4 },
  addStory: { borderColor: "#7B9FFF", borderStyle: "dashed" },
  storyEmoji: { fontSize: 26 },
  storyName: { color: "#A0A0B0", fontSize: 11 },
  card: { backgroundColor: "#1A1735", marginHorizontal: 16, marginBottom: 20, borderRadius: 20, overflow: "hidden" },
  cardHeader: { flexDirection: "row", alignItems: "center", padding: 14, gap: 10 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#7B9FFF", justifyContent: "center", alignItems: "center" },
  avatarText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  username: { color: "#fff", fontWeight: "700", fontSize: 14 },
  location: { color: "#A0A0B0", fontSize: 12, marginTop: 1 },
  more: { color: "#A0A0B0", fontSize: 18 },
  postImg: { width: "100%", height: 260 },
  actions: { flexDirection: "row", paddingHorizontal: 14, paddingVertical: 10, gap: 20 },
  actionItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  actionIcon: { fontSize: 22 },
  actionCount: { color: "#A0A0B0", fontSize: 13, fontWeight: "600" },
  likedCount: { color: "#FF6B8A" },
  savedCount: { color: "#7B9FFF" },
  captionWrap: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 14, paddingBottom: 4 },
  captionUsername: { color: "#fff", fontWeight: "700", fontSize: 13 },
  captionText: { color: "#C0C0D0", fontSize: 13, lineHeight: 20 },
  viewComments: { color: "#A0A0B0", fontSize: 12, paddingHorizontal: 14, paddingBottom: 12 },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", justifyContent: "flex-end" },
  modal: { backgroundColor: "#13112A", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 36 },
  modalHandle: { width: 40, height: 4, backgroundColor: "#2A2450", borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  modalTitle: { color: "#fff", fontSize: 20, fontWeight: "800", marginBottom: 16 },
  modalInput: { backgroundColor: "#1A1735", color: "#fff", padding: 14, borderRadius: 14, marginBottom: 10, fontSize: 14, borderWidth: 1, borderColor: "#2A2450" },
  preview: { width: "100%", height: 160, borderRadius: 14, marginBottom: 12 },
  shareBtn: { backgroundColor: "#7B9FFF", padding: 16, borderRadius: 14, alignItems: "center", marginBottom: 10 },
  shareBtnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  cancel: { color: "#A0A0B0", textAlign: "center", padding: 8, fontSize: 14 },
  noComments: { color: "#A0A0B0", textAlign: "center", padding: 20 },
  commentRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 12 },
  commentAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#7B9FFF", justifyContent: "center", alignItems: "center" },
  commentAvatarText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  commentUsername: { color: "#7B9FFF", fontSize: 12, fontWeight: "700", marginBottom: 2 },
  commentText: { color: "#fff", fontSize: 13, flex: 1 },
  commentInput: { flexDirection: "row", gap: 8, marginBottom: 8 },
  commentBox: { flex: 1, backgroundColor: "#1A1735", color: "#fff", padding: 12, borderRadius: 14, fontSize: 13, borderWidth: 1, borderColor: "#2A2450" },
  sendBtn: { backgroundColor: "#7B9FFF", paddingHorizontal: 18, borderRadius: 14, justifyContent: "center" },
  sendText: { color: "#fff", fontWeight: "800" },
});
