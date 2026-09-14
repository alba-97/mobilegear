import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { AxiosError } from "axios";
import { NotificationItem, notificationService } from "../../services/notification.service";

interface NotificationState {
  items: NotificationItem[];
  unread: number;
  loading: boolean;
  error: string | null;
}

const initialState: NotificationState = {
  items: [],
  unread: 0,
  loading: false,
  error: null,
};

export const fetchNotifications = createAsyncThunk(
  "notifications/fetchNotifications",
  async (unreadOnly: boolean | undefined, { rejectWithValue }) => {
    try {
      return await notificationService.getAll(unreadOnly ?? false);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to fetch notifications");
      }
      return rejectWithValue("Failed to fetch notifications");
    }
  },
);

export const readNotification = createAsyncThunk(
  "notifications/readNotification",
  async (id: number, { rejectWithValue }) => {
    try {
      await notificationService.markRead(id);
      return id;
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to mark notification");
      }
      return rejectWithValue("Failed to mark notification");
    }
  },
);

export const readAllNotifications = createAsyncThunk(
  "notifications/readAllNotifications",
  async (_, { rejectWithValue }) => {
    try {
      await notificationService.markAllRead();
      return true;
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to mark notifications");
      }
      return rejectWithValue("Failed to mark notifications");
    }
  },
);

const notificationSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: {
    clearNotifications: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.notifications || [];
        state.unread = action.payload.unread ?? 0;
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(readNotification.fulfilled, (state, action) => {
        state.items = state.items.map((item) =>
          item.id === action.payload ? { ...item, readAt: new Date().toISOString() } : item,
        );
        state.unread = Math.max(0, state.unread - 1);
      })
      .addCase(readAllNotifications.fulfilled, (state) => {
        state.items = state.items.map((item) => ({
          ...item,
          readAt: item.readAt ?? new Date().toISOString(),
        }));
        state.unread = 0;
      });
  },
});

export const { clearNotifications } = notificationSlice.actions;
export default notificationSlice.reducer;
