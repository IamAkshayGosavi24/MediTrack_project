import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { unauthorized } from '../utils/errors';

const REFRESH_COOKIE_NAME = 'meditrack_refresh';

function parseCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

function setRefreshCookie(res: Response, refreshToken: string): void {
  const isProd = process.env.NODE_ENV === 'production';
  const attrs = [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(refreshToken)}`,
    'Path=/api/v1/auth',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${7 * 24 * 60 * 60}`,
  ];
  if (isProd) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearRefreshCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${REFRESH_COOKIE_NAME}=; Path=/api/v1/auth; HttpOnly; SameSite=Strict; Max-Age=0`
  );
}

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login(req.body ?? {});
    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({ success: true, data: result });
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    const token =
      req.body?.refreshToken ?? parseCookieValue(req.headers.cookie, REFRESH_COOKIE_NAME);
    const result = await this.authService.refresh(token);
    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({ success: true, data: result });
  };

  logout = async (req: Request, res: Response): Promise<void> => {
    const token =
      req.body?.refreshToken ?? parseCookieValue(req.headers.cookie, REFRESH_COOKIE_NAME);
    await this.authService.logout(token);
    clearRefreshCookie(res);
    res.status(204).end();
  };

  registerPatient = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.registerPatient(req.body ?? {});
    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({ success: true, data: result });
  };

  recover = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.recoverAccount(req.body?.email);
    res.status(200).json({ success: true, data: result });
  };

  me = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw unauthorized();
    const result = await this.authService.getMe(req.user.sub);
    res.status(200).json({ success: true, data: result });
  };
}
