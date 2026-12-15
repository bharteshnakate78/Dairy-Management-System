
const API = (
  import.meta.env.VITE_API_URL || "http://localhost:8080/api"
).replace(/\/+$/, "");

export const today = () => new Date().toLocaleDateString("en-CA");

export const startOfMonth = () => `${today().slice(0, 8)}01`;

export const money = (n) =>
  `₹ ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const number = (n) =>
  Number(n || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

export async function request(path, options = {}) {
  const token = localStorage.getItem("datta_token");

  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const raw = await response.text();

  let data = null;

  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = raw;
  }

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem("datta_token");
      localStorage.removeItem("datta_user");
      window.dispatchEvent(new Event("datta:logout"));
    }

    throw new Error(
      data?.message ||
        data?.error ||
        (typeof data === "string"
          ? data
          : `Request failed (${response.status})`)
    );
  }

  return data;
}


// const API = (
//   import.meta.env.VITE_API_URL || "http://localhost:8080/api"
  
// ).replace(/\/$/, "");

// export const today = () => new Date().toLocaleDateString("en-CA");
// export const startOfMonth = () => `${today().slice(0, 8)}01`;
// export const money = (n) =>
//   `₹ ${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// export const number = (n) =>
//   Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });

// export async function request(path, options = {}) {
//   const token = localStorage.getItem("datta_token");
//   const response = await fetch(`${API}${path}`, {
//     ...options,
//     headers: {
//       "Content-Type": "application/json",
//       ...(token ? { Authorization: `Bearer ${token}` } : {}),
//       ...(options.headers || {}),
//     },
//   });
//   const raw = await response.text();
//   let data = null;
//   try {
//     data = raw ? JSON.parse(raw) : null;
//   } catch {
//     data = raw;
//   }
//   if (!response.ok) {
//     if (response.status === 401) {
//       localStorage.removeItem("datta_token");
//       localStorage.removeItem("datta_user");
//       window.dispatchEvent(new Event("datta:logout"));
//     }
//     throw new Error(
//       data?.message ||
//         data?.error ||
//         (typeof data === "string"
//           ? data
//           : `Request failed (${response.status})`),
//     );
//   }
//   return data;
// }
