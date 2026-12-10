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
    const action = dados.action ?? "consent";

    if (dados.gclid !== "TESTE456") {
      return new Response("TEST ONLY", {
        status: 400
      });
    }

    if (!["consent", "revoke"].includes(action)) {
      return new Response("INVALID ACTION", {
        status: 400
      });
    }

    if (action === "revoke" &&
        (typeof dados.consent_id !== "string" ||
         !/^[a-f0-9-]{36}$/i.test(dados.consent_id))) {
      return new Response("INVALID CONSENT ID", {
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
        action: action,
        gclid: dados.gclid,
        consent_id: dados.consent_id,
revocation_key: dados.revocation_key
      })
    });

    const result = await response.json();
    const esperado = action === "revoke"
      ? "REVOKED"
      : "OK";

    if (!response.ok ||
        result.status !== esperado ||
        result.test !== true) {
      return new Response("CONSENT ERROR", {
        status: 502
      });
    }

    if (action === "consent") {
  if (typeof result.consent_id !== "string" ||
      typeof result.revocation_key !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(result.revocation_key)) {
    return new Response("CONSENT ERROR", {
      status: 502
    });
  }

  return Response.json({
    status: "OK",
    consent_id: result.consent_id,
    revocation_key: result.revocation_key,
    test: true
  }, {
    headers: {
      "Cache-Control": "no-store"
    }
  });
}

return Response.json({
  status: "REVOKED",
  test: true
}, {
  headers: {
    "Cache-Control": "no-store"
  }
});

  } catch {
    return new Response("CONNECTION ERROR", {
      status: 502
    });
  }
}
