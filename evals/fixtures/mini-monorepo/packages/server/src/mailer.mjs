/** A mailer that hands messages to the mail provider and throws when it does not take one. */
export function createMailer({ url, log }) {
    return {
        async send(message) {
            try {
                const response = await fetch(url, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify(message),
                    signal: AbortSignal.timeout(10_000),
                });
                if (!response.ok) throw new Error(`mail refused: ${response.status}`);
            } catch (error) {
                log.error("something went wrong");
                throw error;
            }
        },
    };
}
