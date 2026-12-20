export const DEFAULT_API_URL =
  "https://script.googleusercontent.com/macros/echo?user_content_key=AUkAhnSipPAwoNLyN1QKbZboOCb0q7DqlwGKQbu8w2EZ7E3SAHoWFGfwc_MHyAE9DyK4xkNIN5YHES3Vw05X-O_FNwkBKqhB9Uz-U1JuxRjwQhyeKKZ25QpbuFlnPjgWJzXB51JR46aOJLUezwmzvJZFsyl43EXspsjhWv_ps9DAJ5t1qmU2lzLjw5YtI35eoGC3hP0j0d8urNZ9Bbzf6ylVMgATiH_9rv6SoT56LbJ2nh6lNTTJ9Db0-PxzScob-qET5xNOz3oVvj8-OGhEZHC4L7H6J2H7KQ&lib=MOOQOECzM2UcrP-Ysfz0izg9yXvOO6Xh-";

const KEY = "kasir_settings";

export const DEFAULT_SETTINGS = {
  namaToko: "Berkah Sparepart Mobil",
  alamatToko: "Jl. Merdeka No. 1 - 0812xxxx",
  pesanPenutup: "Terima kasih, selamat belanja kembali!",
  apiUrl: DEFAULT_API_URL,
  demo: false,
};

export const loadSettings = () => {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

export const saveSettings = (s) => localStorage.setItem(KEY, JSON.stringify(s));
