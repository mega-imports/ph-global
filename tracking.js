(() => {
  const valorGclid = new URLSearchParams(
    window.location.search
  ).get('gclid');

  const gclid = valorGclid &&
    /^[A-Za-z0-9_-]{1,256}$/.test(valorGclid)
    ? valorGclid : null;

  const link = document.getElementById('affiliate-link');
  const status = document.getElementById('tracking-status');
  const aceitar = document.getElementById('tracking-accept');
  const recusar = document.getElementById('tracking-decline');
  const painel = document.getElementById('tracking-consent');

  if (!link || !status || !aceitar || !recusar || !painel) return;

  const base = link.getAttribute('href');
  const chaveTeste = 'phglobal_consent_test_v2';
  const chaveReal = 'phglobal_consent_live_v1';

  link.href = base;
  link.referrerPolicy = 'no-referrer';

  function ler(chave) {
    const salvo = JSON.parse(localStorage.getItem(chave));

    if (!salvo) return null;

    const registro = {
      consent_id: salvo.consent_id,
      revocation_key: salvo.revocation_key,
      gclid: salvo.gclid ||
        (chave === chaveTeste ? 'TESTE456' : null)
    };

    if (
      typeof registro.consent_id !== 'string' ||
      !/^[a-f0-9-]{36}$/i.test(registro.consent_id) ||
      typeof registro.revocation_key !== 'string' ||
      !/^[A-Za-z0-9_-]{43}$/.test(registro.revocation_key) ||
      typeof registro.gclid !== 'string' ||
      !/^[A-Za-z0-9_-]{1,256}$/.test(registro.gclid) ||
      (registro.gclid === 'TESTE456') !== (chave === chaveTeste)
    ) {
      throw new Error('Invalid stored consent');
    }

    return registro;
  }

  let chave = gclid === 'TESTE456'
    ? chaveTeste : chaveReal;

  try {
    if (!gclid && !ler(chaveReal) && ler(chaveTeste)) {
      chave = chaveTeste;
    }

    if (!gclid && !ler(chave)) return;

  } catch {
    status.textContent = 'Measurement unavailable.';
  }

  painel.hidden = false;
  aceitar.disabled = !gclid;

  let escolha = 0;
  let fila = Promise.resolve();
  let registroLocal = null;

  async function enviar(action, registro) {
    const identificador = action === 'revoke'
      ? registro.gclid : gclid;

    const response = await fetch('/.netlify/functions/consent', {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        action: action,
        gclid: identificador,
        consent_id: registro?.consent_id,
        revocation_key: registro?.revocation_key
      })
    });

    const result = await response.json();

    if (!response.ok ||
        result.test !== (identificador === 'TESTE456')) {
      throw new Error('Consent error');
    }

    return result;
  }

  async function retirar(registro) {
    if (!registro) return;

    const result = await enviar('revoke', registro);

    if (result.status !== 'REVOKED') {
      throw new Error('Revocation error');
    }

    if (registroLocal?.consent_id === registro.consent_id) {
      registroLocal = null;
    }

    const salvo = ler(chave);

    if (salvo?.consent_id === registro.consent_id) {
      localStorage.removeItem(chave);
    }
  }

  async function revogar() {
    await retirar(registroLocal);
    await retirar(ler(chave));
  }

  function executar(tarefa) {
    if (navigator.locks?.request) {
      return navigator.locks.request(
        'phglobal-consent-' + chave,
        tarefa
      );
    }

    return tarefa();
  }

  aceitar.onclick = function () {
    const tentativa = ++escolha;

    link.href = base;
    status.textContent = 'Saving preference...';

    fila = fila.catch(() => {}).then(() =>
      executar(async () => {
        if (tentativa !== escolha || !gclid) return;

        try {
          await revogar();

          if (tentativa !== escolha) return;

          localStorage.setItem(chave + '_probe', '1');
          localStorage.removeItem(chave + '_probe');

          const result = await enviar('consent', null);

          if (result.status !== 'OK' ||
              typeof result.consent_id !== 'string' ||
              !/^[a-f0-9-]{36}$/i.test(result.consent_id) ||
              typeof result.revocation_key !== 'string' ||
              !/^[A-Za-z0-9_-]{43}$/.test(result.revocation_key)) {
            throw new Error('Invalid consent');
          }

          registroLocal = {
            consent_id: result.consent_id,
            revocation_key: result.revocation_key,
            gclid: gclid
          };

          try {
            localStorage.setItem(
              chave,
              JSON.stringify(registroLocal)
            );
          } catch {
            await retirar(registroLocal);
            throw new Error('Storage unavailable');
          }

          if (tentativa !== escolha) {
            await revogar();
            return;
          }

          const destino = new URL(base);

          destino.searchParams.set(
            'cid',
            registroLocal.consent_id
          );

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
          status.textContent = 'Measurement unavailable. Please retry.';
        }
      })
    );
  };

  recusar.onclick = function () {
    const tentativa = ++escolha;

    link.href = base;
    status.textContent = 'Saving preference...';

    fila = fila.catch(() => {}).then(() =>
      executar(async () => {
        try {
          await revogar();

          if (tentativa === escolha) {
            status.textContent = 'Measurement declined.';
          }

        } catch {
          if (tentativa === escolha) {
            status.textContent =
              'Measurement stopped locally. Please retry withdrawal.';
          }
        }
      })
    );
  };

  window.addEventListener('storage', function (evento) {
    if (evento.key === chave || evento.key === null) {
      link.href = base;
      status.textContent = 'Measurement preference changed.';
    }
  });
})();
