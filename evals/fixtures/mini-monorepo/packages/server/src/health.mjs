/** Tells the gateway that the process is up. */
export async function healthRoutes(app) {
    app.get("/health", async () => ({ status: "ok" }));
}
