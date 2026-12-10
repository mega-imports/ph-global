(() => {
  const gclid = new URLSearchParams(
    window.location.search
  ).get('gclid');

 const link = document.getElementById('affiliate-link');
const base = link.getAttribute('href');
const status = document.getElementById('tracking-status');
  const chaveConsentimento = 'phglobal_consent_test_v2';

let consentId = null;
let revocationKey = null;

if (gclid === 'TESTE456' || !gclid) {
  try {
    const salvo = JSON.parse(
      localStorage.getItem(chaveConsentimento)
    );

    if (salvo &&
        typeof salvo.consent_id === 'string' &&
        typeof salvo.revocation_key === 'string' &&
        /^[A-Za-z0-9_-]{43}$/.test(salvo.revocation_key)) {
      consentId = salvo.consent_id;
      revocationKey = salvo.revocation_key;
    }
  } catch {
    consentId = null;
    revocationKey = null;
  }
}
  let escolha = 0;
  let fila = Promise.resolve();
  let revogacaoPendente = false;

  link.href = base;
  link.referrerPolicy = 'no-referrer';

  if (!gclid && !consentId) return;

if (!gclid) {
  document.getElementById('tracking-accept').disabled = true;
}

  document.getElementById('tracking-consent').hidden = false;

  async function enviar(action, id) {
    const response = await fetch('/.netlify/functions/consent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
       revocation_key: action === 'revoke' ? revocationKey : undefined,
        action: action,
        gclid: action === 'revoke' ? 'TESTE456' : gclid,
        consent_id: id
      })
    });

    const result = await response.json();

    if (!response.ok || result.test !== true) {
      throw new Error('Consent error');
    }

    return result;
  }

  async function revogar() {
    if (!consentId) return;

    revogacaoPendente = true;

    const result = await enviar('revoke', consentId);

    if (result.status !== 'REVOKED') {
      throw new Error('Revocation error');
    }

    try {
  const salvo = JSON.parse(
    localStorage.getItem(chaveConsentimento)
  );

  if (salvo &&
      salvo.consent_id === consentId &&
      salvo.revocation_key === revocationKey) {
    localStorage.removeItem(chaveConsentimento);
  }
} catch {
  // Armazenamento indisponivel
}

consentId = null;
revocationKey = null;
revogacaoPendente = false;
  }

  document.getElementById('tracking-accept').onclick = function () {
    const tentativa = ++escolha;

    link.href = base;
    status.textContent = 'Saving preference...';

    fila = fila.then(async () => {
      if (tentativa !== escolha) return;

      try {
        if (gclid !== 'TESTE456') {
          throw new Error('Test only');
        }

        if (revogacaoPendente) {
          await revogar();
        }

        if (!consentId) {
          const result = await enviar('consent', null);

          if (result.status !== 'OK' ||
              !result.consent_id) {
            throw new Error('Consent error');
          }

         if (typeof result.revocation_key !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(result.revocation_key)) {
  throw new Error('Invalid revocation key');
}

consentId = result.consent_id;
revocationKey = result.revocation_key;

try {
  localStorage.setItem(
    chaveConsentimento,
    JSON.stringify({
      consent_id: consentId,
      revocation_key: revocationKey
    })
  );
} catch {
  // Armazenamento indisponivel
}
        }

        if (tentativa !== escolha) return;

        const destino = new URL(base);

destino.searchParams.set('cid', consentId);

const parametros = new URLSearchParams(
  destino.hash.slice(1)
);

parametros.set('cam', 'google_search');

destino.hash = parametros.toString();

link.href = destino.toString();

        status.textContent = 'Measurement accepted.';

      } catch {
        if (tentativa !== escolha) return;

        link.href = base;
        status.textContent = 'Measurement unavailable.';
      }
    });
  };

  document.getElementById('tracking-decline').onclick = function () {
    const tentativa = ++escolha;

    link.href = base;
    status.textContent = 'Saving preference...';

    fila = fila.then(async () => {
      try {
        await revogar();

        if (tentativa === escolha) {
          status.textContent = 'Measurement declined.';
        }

      } catch {
        if (tentativa === escolha) {
          status.textContent = 'Measurement stopped. Please retry withdrawal.';
        }
      }
    });
  };
})();
