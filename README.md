# Smart Bookmark App

A real-time bookmark manager built with Next.js and Supabase.

## Features

- Google OAuth authentication
- Add bookmarks (URL + title)
- Private bookmarks per user
- Real-time updates across tabs
- Delete bookmarks
- Deployed on Vercel


## Tech Stack

- **Frontend**: Next.js 14 (App Router), Tailwind CSS
- **Backend**: Supabase (PostgreSQL, Auth, Realtime)
- **Deployment**: Vercel


## Live Demo

🔗 [https://smart-bookmark-app-red.vercel.app]

## Local Development

1. Clone the repository:
```bash
   git clone https://github.com/ahezamahewark-01/Smart-Bookmark-App.git
   cd smart-bookmark-app
```

2. Install dependencies:
```bash
   npm install
```

3. Set up environment variables:
   Create `.env.local`:
```env
   NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

4. Run development server:
```bash
   npm run dev
```

5. Open [http://localhost:3000]


## Problems Faced & Solutions

### **Problem 1: Real-time Updates Not Working Initially and Refresh to Sync Problem**

**Issue 1** Post-Login Failure: Immediately after a successful Google OAuth login, the console would show WebSocket connection failed and the subscription status would result in a TIMEOUT.

**Issue 2** The Ghost State: Realtime updates (adding or deleting bookmarks) would not reflect in the UI on the same tab where the login occurred.

**Issue 3** The Refresh Fix: If the user manually refreshed the browser, the subscription status would switch to SUBSCRIBED, and Realtime would begin working perfectly.

**Approach and Root Cause**: 
- Upon login, the console shows Sign-in successful, but immediately follows with WebSocket connection failed and Subscription status: TIMED_OUT.
- However user.email is visible in the UI (meaning the user object is "truthy"), but the Realtime connection—which depends on that same user—is failing.
- Noticed that a browser refresh resolves the issue points directly to a initialization sequence problem rather than a permanent code error or server outage.
- By adding console.log("Current User:", user) inside the useEffect, noticed that during the first render after login, current user log twice followed by subscription status closed and timeout follwed by websocket error.
-  Upon login, user state updated, but the Supabase client had not yet finished persisting the token to local storage.
- The useEffect triggered while the connection was still effectively "anonymous."
- As the user object updated a second time with full data, React would trigger the useEffect cleanup (closing the first connection) and attempt a second connection. Because Row Level Security (RLS) was enabled, the server rejected the unauthenticated WebSocket request, leading to a TIMED_OUT status.
- The issue was a race condition between the React component lifecycle and Supabase's authentication handshake.

**Solution**:
- The fix involved transitioning from a generic (user) check to a strict (user?.id) check within the useEffect hook.
- Using if (!user) in realtime subscription code as a guard was too broad. 
- By checking specifically for user?.id, effectively force the Realtime logic to wait until the Supabase Auth process has reached a stable state.
- By the time user.id is available, the session token is fully persisted in the client. This ensures the WebSocket handshake includes the correct authorization headers, satisfying RLS requirements without needing a page refresh.
- Using user?.id in the dependency array prevents the "double-fire" effect seen with the generic user object, ensuring only one stable connection is attempted.


### **Problem 2: Flickering Effect**

 **Issue**: By switching tab a user will notice the flicking effect before updates. This was not smooth. Also the local state update and the real-time event both are firing together. 

 **Approach and Root Cause**: Initially to render changes on the same tab I used optimistic UI updates (manually updating state after database operations using setBookmark[]) combined with real-time subscriptions.

**Solution**:
- Switched to a pure real-time approach where the database is the single source of truth:
- I rewrote the realtime subscription code and removed all optimistic updates. 
- The real-time subscription then handles all UI updates. 
- Zero flickering and perfect synchronization across all tabs.


### **Problem 3: DELETE Operations Not Triggering Real-time Events**

**Issue**: When deleting a bookmark, the real-time subscription would receive INSERT events correctly, but DELETE events wouldn't fire. The bookmark would be removed from the database but the UI wouldn't update until manual refresh.

**Approach and Root Cause**: PostgreSQL's default replica identity is set to `DEFAULT`, which only includes the primary key in DELETE events. However, Supabase's real-time system needs the full row data to properly broadcast DELETE events to subscribed clients.

**Solution**:
Changed the table's replica identity to include all columns:
```sql
-- Enable full replica identity for DELETE events
ALTER TABLE bookmarks REPLICA IDENTITY FULL;
```

### **Problem 4: Production Deployment - OAuth Redirect Loop**

**Issue**: After deploying to Vercel, clicking "Sign in with Google" would redirect to `localhost:3000` instead of the production URL, causing a "This site can't be reached" error.

**Root Cause**: Supabase's site URL was still configured for local development.

**Solution**:
Updated Supabase URL configuration for production and pasted vercel URL in site URL.


## Database Schema

### bookmarks table
| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| created_at | timestamptz | Auto timestamp |
| user_id | uuid | Foreign key to auth.users |
| title | text | Bookmark title |
| url | text | Bookmark URL |




