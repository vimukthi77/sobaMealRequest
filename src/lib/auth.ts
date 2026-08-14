import { SignJWT, jwtVerify } from 'jose';

const SECRET = process.env.JWT_SECRET || 'ukchammery_secret_key_2026_jwt_auth_token_secret_xyz';
const SECRET_KEY = new TextEncoder().encode(SECRET);

export interface TokenPayload {
  userId: string;
  email: string;
  role: 'admin' | 'cook' | 'user';
  name: string;
}

export async function signToken(payload: TokenPayload): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(SECRET_KEY);
}

export async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET_KEY);
    return payload as unknown as TokenPayload;
  } catch (err) {
    return null;
  }
}
