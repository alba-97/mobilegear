import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { AxiosError } from "axios";
import { ReturnRequest, ReturnRequestInput } from "../../interfaces/returns";
import { returnService } from "../../services/return.service";

interface ReturnsState {
  items: ReturnRequest[];
  loading: boolean;
  error: string | null;
  filter: string;
}

const initialState: ReturnsState = {
  items: [],
  loading: false,
  error: null,
  filter: "",
};

export const fetchMyReturns = createAsyncThunk(
  "returns/fetchMyReturns",
  async (_, { rejectWithValue }) => {
    try {
      return await returnService.getMine();
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to fetch returns");
      }
      return rejectWithValue("Failed to fetch returns");
    }
  },
);

export const fetchAllReturns = createAsyncThunk(
  "returns/fetchAllReturns",
  async (_, { getState, rejectWithValue }) => {
    try {
      const state = getState() as { returns: ReturnsState };
      return await returnService.getAll(state.returns.filter);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to fetch returns");
      }
      return rejectWithValue("Failed to fetch returns");
    }
  },
);

export const requestReturn = createAsyncThunk(
  "returns/requestReturn",
  async (
    { orderId, payload }: { orderId: number; payload: ReturnRequestInput },
    { rejectWithValue },
  ) => {
    try {
      return await returnService.request(orderId, payload);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to request return");
      }
      return rejectWithValue("Failed to request return");
    }
  },
);

export const decideReturn = createAsyncThunk(
  "returns/decideReturn",
  async ({ id, status }: { id: number; status: string }, { rejectWithValue }) => {
    try {
      return await returnService.decide(id, status);
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to update return");
      }
      return rejectWithValue("Failed to update return");
    }
  },
);

const returnsSlice = createSlice({
  name: "returns",
  initialState,
  reducers: {
    setReturnFilter: (state, action) => {
      state.filter = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyReturns.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMyReturns.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.returns || [];
      })
      .addCase(fetchMyReturns.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchAllReturns.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAllReturns.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.returns || [];
      })
      .addCase(fetchAllReturns.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(requestReturn.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
        state.error = null;
      })
      .addCase(requestReturn.rejected, (state, action) => {
        state.error = action.payload as string;
      })
      .addCase(decideReturn.fulfilled, (state, action) => {
        const index = state.items.findIndex((item) => item.id === action.payload.id);
        if (index !== -1) state.items[index] = action.payload;
      })
      .addCase(decideReturn.rejected, (state, action) => {
        state.error = action.payload as string;
      });
  },
});

export const { setReturnFilter } = returnsSlice.actions;
export default returnsSlice.reducer;
