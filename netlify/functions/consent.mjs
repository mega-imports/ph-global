export default async function (request) {
  if (request.method !== "POST") {
    return new Response("METHOD NOT ALLOWED", {
      status: 405
    });
  }

  const token = process.env.POSTBACK_TOKEN;
  const script = process.env.APPS_SCRIPT_URL;

  if (!token || !script) {
    return new Response("CONFIG ERROR", {
      status: 503
    });
  }

  try {
    const dados = await request.json();

    if (dados.gclid !== "TESTE456") {
      return new Response("TEST ONLY", {
        status: 400
      });
    }

    const response = await fetch(script, {
      method: "POST",
      redirect: "follow",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        token: token,
        action: "consent",
        gclid: dados.gclid
      })
    });

    const result = await response.json();

    if (!response.ok ||
        result.status !== "OK" ||
        result.test !== true) {
      return new Response("CONSENT ERROR", {
        status: 502
      });
    }

    return Response.json({
      status: "OK",
      consent_id: result.consent_id,
      test: true
    });

  } catch {
    return new Response("CONNECTION ERROR", {
      status: 502
    });
  }
}
