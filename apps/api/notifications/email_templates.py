from django.utils.html import escape


def _is_safe_http_url(url: str) -> bool:
    trimmed = url.strip()
    return trimmed.startswith("https://") or trimmed.startswith("http://")


def _format_body_paragraphs(body: str) -> str:
    paragraphs = [block.strip() for block in body.strip().split("\n\n") if block.strip()]
    if not paragraphs:
        return ""
    rendered: list[str] = []
    for block in paragraphs:
        escaped_lines = "<br />".join(escape(line.strip()) for line in block.splitlines() if line.strip())
        if escaped_lines:
            rendered.append(
                f'<p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#27272a;">{escaped_lines}</p>'
            )
    return "\n".join(rendered)


def render_branded_email_html(
    *,
    subject: str,
    heading: str,
    body: str,
    cta_label: str = "",
    cta_url: str = "",
    footer_note: str = "",
) -> str:
    """Render an inline-styled HTML transactional email matching the leRhem brand."""
    safe_subject = escape(subject.strip())
    safe_heading = escape(heading.strip() or subject.strip())
    body_html = _format_body_paragraphs(body)

    cta_block = ""
    clean_cta_url = cta_url.strip()
    if cta_label.strip() and _is_safe_http_url(clean_cta_url):
        safe_label = escape(cta_label.strip())
        safe_url = escape(clean_cta_url)
        cta_block = f"""
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 16px 0;">
          <tr>
            <td align="center" bgcolor="#2563eb" style="border-radius:10px;">
              <a href="{safe_url}" target="_blank" rel="noopener noreferrer"
                 style="display:inline-block;padding:12px 22px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">
                {safe_label}
              </a>
            </td>
          </tr>
        </table>
        <p style="margin:0 0 12px 0;font-size:12px;line-height:1.5;color:#71717a;word-break:break-all;">
          If the button does not open, copy this URL:<br />
          <a href="{safe_url}" style="color:#2563eb;text-decoration:underline;">{safe_url}</a>
        </p>"""

    safe_footer = escape(
        footer_note.strip()
        or "leRhem Systems Architecture · Automated notification from portal.lerhem.dev"
    )

    return f"""<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>{safe_subject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f4f5;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background-color:#18181b;padding:20px 28px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#ffffff;">
                      leRhem
                    </td>
                    <td align="right" style="font-size:12px;font-weight:600;color:#a3e635;text-transform:uppercase;letter-spacing:0.06em;">
                      Client Portal
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="height:4px;background-color:#a3e635;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 16px 0;font-size:20px;line-height:1.3;font-weight:700;color:#18181b;">
                  {safe_heading}
                </h1>
                {body_html}
                {cta_block}
              </td>
            </tr>
            <tr>
              <td style="border-top:1px solid #e4e4e7;background-color:#fafafa;padding:16px 28px;font-size:12px;line-height:1.5;color:#71717a;">
                {safe_footer}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>"""


def build_email_content(
    *,
    subject: str,
    heading: str,
    body: str,
    cta_label: str = "",
    cta_url: str = "",
    footer_note: str = "",
) -> tuple[str, str]:
    """Return a (plain_text, html_body) pair for multipart transactional email."""
    plain_parts = [body.strip()]
    if cta_url.strip():
        label = cta_label.strip() or "Open link"
        plain_parts.append(f"{label}: {cta_url.strip()}")
    plain_text = "\n\n".join(part for part in plain_parts if part) + "\n"
    html_body = render_branded_email_html(
        subject=subject,
        heading=heading,
        body=body,
        cta_label=cta_label,
        cta_url=cta_url,
        footer_note=footer_note,
    )
    return plain_text, html_body
