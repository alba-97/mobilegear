import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { AxiosError } from "axios";
import axios from "axios";
import type { SalesReport } from "../../lib/reports";

interface ReportsState {
  report: SalesReport | null;
  period: number;
  loading: boolean;
  error: string | null;
}

const initialState: ReportsState = {
  report: null,
  period: 30,
  loading: false,
  error: null,
};

const API_URL = "/api";

export const fetchReports = createAsyncThunk(
  "reports/fetchReports",
  async (days: number, { rejectWithValue }) => {
    try {
      const { data } = await axios.get<SalesReport>(`${API_URL}/admin/reports?days=${days}`, {
        withCredentials: true,
      });
      return { report: data, period: days };
    } catch (error: unknown) {
      if (error instanceof AxiosError) {
        return rejectWithValue(error.response?.data?.message || "Failed to fetch reports");
      }
      return rejectWithValue("Failed to fetch reports");
    }
  },
);

const reportsSlice = createSlice({
  name: "reports",
  initialState,
  reducers: {
    setPeriod: (state, action) => {
      state.period = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchReports.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchReports.fulfilled, (state, action) => {
        state.loading = false;
        state.report = action.payload.report;
        state.period = action.payload.period;
      })
      .addCase(fetchReports.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const { setPeriod } = reportsSlice.actions;
export default reportsSlice.reducer;
