const domain = process.env.CHATPLACE_DOMAIN || "chatplace.io";
if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(domain)) throw new Error("Укажите домен без протокола и пути");
export const landing = "https://" + domain + "/";
export const app = "https://app." + domain;
export const api = "https://api." + domain;
