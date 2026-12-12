export default async function (request) {
  const url = new URL(request.url);
  const token = process.env.POSTBACK_TOKEN;
const tokenInterno = process.env.APPS_SCRIPT_TOKEN;
const script = process.env.APPS_SCRIPT_URL;

if (!token || !tokenInterno || !script) {
    return new Response("CONFIG ERROR", {
      status: 503
    });
  }

  if (request.method !== "GET") {
    return new Response("METHOD NOT ALLOWED", {
      status: 405
    });
  }

  if (url.searchParams.get("token") !== token) {
    return new Response("UNAUTHORIZED", {
      status: 401
    });
  }

  try {
    const campos = [
  "cid", "value", "currency", "id",
  "type", "order_type", "product",
  "time", "test", "order_id", "billing_type"
];

const dados = {
  action: "postback",
  token: tokenInterno
};

for (const campo of campos) {
  if (url.searchParams.has(campo)) {
    dados[campo] = url.searchParams.get(campo);
  }
}

const response = await fetch(script, {
  method: "POST",
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify(dados),
  redirect: "follow"
});

    const result = (await response.text()).trim();

    const teste = url.searchParams.get("test") === "1";

const aceitos = teste
  ? ["TEST OK"]
  : ["OK", "DUPLICATE", "IGNORED", "NO CONSENT"];

if (response.ok && aceitos.includes(result)) {
  return new Response(result, {
    status: 200
  });
}

    return new Response("UPSTREAM ERROR", {
      status: 502
    });

  } catch {
    return new Response("CONNECTION ERROR", {
      status: 502
    });
  }
}
