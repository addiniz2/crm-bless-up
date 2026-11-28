-- Link da política de privacidade da Bless nos formulários do site (publicada em 28/11/2026 no WordPress).
-- O formulário mostra o link no cartão de consentimento quando definition.privacyUrl existe.
update public.site_form
   set definition = jsonb_set(definition, '{privacyUrl}',
         to_jsonb('https://blessupmkt.com/politica-de-privacidade-bless-up-marketing-integrado/'::text))
 where slug in ('espanha', 'brasil');
