"use client"; 

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Home() {
  const [user, setUser] = useState(null);
  const [bookmarks, setBookmarks] = useState([]);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");

  // Load bookmarks
  async function loadBookmarks() {
    const { data, error } = await supabase
      .from("bookmarks")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      console.error(error);
      alert("Unable to load bookmarks");
    }
    setBookmarks(data || []);
  }

  // Authentication
 useEffect(() => {
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    const currentUser = session?.user ?? null;
    setUser(currentUser);
    
    if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
      loadBookmarks();
    } else if (event === 'SIGNED_OUT') {
      setBookmarks([]);
    }
  });
  return () => subscription.unsubscribe(); 
}, []);

  // Sign In
 async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: window.location.origin, 
    },
  });
  if (error) {
    console.error("Sign in error:", error.message);
    alert(`Failed to sign in: ${error.message}`);
    return;
  }
}

  // Sign Out
async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Sign out error:", error.message);
      alert(`Failed to sign out: ${error.message}`);
    }
  }

  // Realtime Subscription
 useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel('public:bookmarks')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'bookmarks',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          setBookmarks((prev) => [payload.new, ...prev]);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'bookmarks',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          setBookmarks((prev) => prev.filter((b) => b.id !== payload.old.id));
        }
      )
      .subscribe((status, err) => {
        console.log('Subscription status:', status);
        if (err) {
          console.error('Subscription error:', err);
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  // Add bookmark
  async function addBookmark(e) {
    e.preventDefault();
    if (!title.trim() || !url.trim()) {
      alert("Please fill in both fields");
      return;
    }
    const { error } = await supabase
      .from("bookmarks")
      .insert([{ user_id: user.id, title, url }]);
    if (error) {
      console.error("Error adding bookmark:", error);
      alert("Failed to add bookmark. Please try again.");
    }else{
        setTitle("");
      setUrl("");
    }
  }

  // Delete bookmark
  async function deleteBookmark(id) {
    const { error } = await supabase.from("bookmarks").delete().eq("id", id);
    if (error) {
      console.error("Error deleting bookmark:", error);
      alert("Failed to delete bookmark. Please try again.");
      loadBookmarks();
    }
  }

  // --------------------------------------------------------- UI -----------------------------------------------------------------

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-purple-100">
        <div className="bg-gradient-to-br from-purple-100 to-purple-200 p-8 rounded-lg shadow-lg text-center">
          <h1 className="text-4xl font-bold mb-4 text-gray-800">
            Smart Bookmark App
          </h1>
          <p className="text-gray-600 mb-6">Save and manage your bookmarks</p>
          <button
            onClick={signInWithGoogle}
            className="bg-purple-500 text-white px-6 py-3 rounded-lg hover:bg-purple-600 transition font-semibold cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-purple-100">
      {/* Header */}
      <header className="bg-gradient-to-br from-purple-100 to-purple-200 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">My Bookmarks</h1>
          <div className="flex items-center gap-4">
            <span className="text-gray-600">{user.email}</span>
            <button
              onClick={signOut}
              className="bg-purple-500 text-white px-4 py-2 rounded hover:bg-purple-600 transition cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* Add Bookmark Form */}
        <div className="bg-gradient-to-br from-purple-100 to-purple-200 p-6 rounded-lg shadow-md mb-8">
          <h2 className="text-xl font-semibold mb-4 text-gray-800">
            Add New Bookmark
          </h2>
          <form onSubmit={addBookmark} className="space-y-4">
            <div>
              <label className="block text-gray-700 mb-2">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                placeholder="e.g., Abstrabit"
              />
            </div>
            <div>
              <label className="block text-gray-700 mb-2">URL</label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                placeholder="https://abstrabit.com/"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-purple-500 text-white py-2 rounded-lg hover:bg-purple-600 transition font-semibold cursor-pointer"
            >
              Add Bookmark
            </button>
          </form>
        </div>

        {/* Bookmarks List */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-800">
            Your Bookmarks ({bookmarks.length})
          </h2>
          {bookmarks.length === 0 ? (
            <p className="text-gray-500 text-center py-8">
              No bookmarks yet. Add your first one above!
            </p>
          ) : (
            bookmarks.map((bookmark) => (
              <div
                key={bookmark.id}
                className="bg-gradient-to-br from-purple-200 to-purple-300 p-4 rounded-lg shadow-md flex justify-between items-center hover:shadow-lg transition"
              >
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-800">
                    {bookmark.title}
                  </h3>
                  <a
                    href={bookmark.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline text-sm"
                  >
                    {bookmark.url}
                  </a>
                </div>
                <button
                  onClick={() => deleteBookmark(bookmark.id)}
                  className="bg-rose-500 text-white px-4 py-2 rounded hover:bg-red-600 transition cursor-pointer"
                >
                  Delete
                </button>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
