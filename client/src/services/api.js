import axios from "axios";

const backendApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  timeout: 120000,
});

backendApi.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("carecost_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const predictCost = async (data) => (await backendApi.post("/predictions", data)).data;
export const saveEpisode = async (data) => (await backendApi.post("/episodes", data)).data;
export const getEpisodes = async () => (await backendApi.get("/episodes")).data;
export const getAnalytics = async () => (await backendApi.get("/episodes/analytics")).data;
export const deleteEpisode = async (id) => (await backendApi.delete(`/episodes/${id}`)).data;

export default backendApi;

export const sendAiMessage = async (message) => (await backendApi.post("/ai/chat", { message })).data;
