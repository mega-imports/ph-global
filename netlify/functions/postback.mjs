export default async function (request) {
  const url = new URL(request.url);
  const token = process.env.POSTBACK_TOKEN;
  const script = process.env.APPS_SCRIPT_URL;

  if (!token || !script) {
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
    const target = new URL(script);

    const campos = [
  "cid", "value", "currency", "id",
  "type", "order_type", "product",
  "time", "test", "order_id", "billing_type"
];

    target.searchParams.set("token", token);

   for (const campo of campos) {
  if (url.searchParams.has(campo)) {
    target.searchParams.set(
      campo,
      url.searchParams.get(campo)
    );
  }
}

    const response = await fetch(target, {
      method: "GET",
      redirect: "follow"
    });

    const result = (await response.text()).trim();

    if (response.ok &&
        ["OK", "TEST OK", "DUPLICATE", "IGNORED"]
        .includes(result)) {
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
