import crypto from "crypto";

// ────────────────────────────────────────────────────────────
// Telebirr Fabric Payment Utilities & Types
// Docs: https://developer.ethiotelecom.et/
// ────────────────────────────────────────────────────────────

export interface TelebirrConfig {
  apiBase: string;
  fabricAppId: string;
  appSecret: string;
  merchantAppId: string;
  merchantCode: string;
  publicKey: string;
  privateKey: string;
}

export interface FabricOrderParams {
  amount: number | string;
  subject: string;
  outTradeNo: string;
  notifyUrl: string;
  returnUrl: string;
  timeoutExpress?: string; // in minutes, e.g., "30"
}

export interface FabricOrderResponse {
  rawResponse: any;
  checkoutUrl: string;
  orderNo: string;
}

/**
 * Format cryptographic keys from environment variables by wrapping
 * them in appropriate PEM headers and footers if not already formatted.
 */
export function formatPrivateKey(key: string): string {
  if (!key) return "";
  const trimmed = key.trim();
  if (trimmed.includes("-----BEGIN PRIVATE KEY-----")) {
    return trimmed;
  }
  // Replace escaped newlines if present
  const cleanKey = trimmed.replace(/\\n/g, "\n");
  if (cleanKey.includes("-----BEGIN PRIVATE KEY-----")) {
    return cleanKey;
  }
  return `-----BEGIN PRIVATE KEY-----\n${cleanKey}\n-----END PRIVATE KEY-----`;
}

export function formatPublicKey(key: string): string {
  if (!key) return "";
  const trimmed = key.trim();
  if (trimmed.includes("-----BEGIN PUBLIC KEY-----")) {
    return trimmed;
  }
  const cleanKey = trimmed.replace(/\\n/g, "\n");
  if (cleanKey.includes("-----BEGIN PUBLIC KEY-----")) {
    return cleanKey;
  }
  return `-----BEGIN PUBLIC KEY-----\n${cleanKey}\n-----END PUBLIC KEY-----`;
}

/**
 * Helper to generate an alphabetical query string of keys and values,
 * which is the standard string-to-sign format for Telebirr.
 */
export function generatePayloadString(payload: Record<string, any>): string {
  return Object.keys(payload)
    .sort()
    .filter((key) => {
      const val = payload[key];
      return val !== undefined && val !== null && val !== "" && key !== "sign";
    })
    .map((key) => `${key}=${payload[key]}`)
    .join("&");
}

/**
 * SHA256withRSA Signing Processing using Node's native crypto module
 */
export function signSHA256withRSA(data: string, privateKeyPem: string): string {
  const privateKey = formatPrivateKey(privateKeyPem);
  if (!privateKey) {
    throw new Error("Private key is required for SHA256withRSA signing");
  }
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(data, "utf8");
  return signer.sign(privateKey, "base64");
}

/**
 * SHA256withRSA Verification Processing
 */
export function verifySHA256withRSA(
  data: string,
  signatureBase64: string,
  publicKeyPem: string
): boolean {
  const publicKey = formatPublicKey(publicKeyPem);
  if (!publicKey) {
    throw new Error("Public key is required for SHA256withRSA verification");
  }
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(data, "utf8");
  return verifier.verify(publicKey, signatureBase64, "base64");
}

export class TelebirrPaymentService {
  private config: TelebirrConfig;

  constructor(customConfig?: Partial<TelebirrConfig>) {
    this.config = {
      apiBase:
        customConfig?.apiBase ||
        process.env.TELEBIRR_API_BASE ||
        "https://developer.ethiotelecom.et/v1",
      fabricAppId:
        customConfig?.fabricAppId || process.env.TELEBIRR_FABRIC_APP_ID || "",
      appSecret:
        customConfig?.appSecret || process.env.TELEBIRR_APP_SECRET || "",
      merchantAppId:
        customConfig?.merchantAppId ||
        process.env.TELEBIRR_MERCHANT_APP_ID ||
        "",
      merchantCode:
        customConfig?.merchantCode || process.env.TELEBIRR_MERCHANT_CODE || "",
      publicKey:
        customConfig?.publicKey || process.env.TELEBIRR_PUBLIC_KEY || "",
      privateKey:
        customConfig?.privateKey || process.env.TELEBIRR_PRIVATE_KEY || "",
    };
  }

  /**
   * Generates a random cryptographic nonce.
   */
  public generateNonce(len = 32): string {
    return crypto.randomBytes(len).toString("hex").slice(0, len);
  }

  /**
   * Generates the current timestamp in Telebirr's expected format (YYYYMMDDHHMMSS)
   */
  public getTimestamp(): string {
    return new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
  }

  /**
   * Step 1: Apply for a Fabric Token (OAuth Client Credentials)
   */
  public async getFabricToken(): Promise<string> {
    if (!this.config.appSecret) {
      throw new Error("TELEBIRR_APP_SECRET is not configured");
    }

    const res = await fetch(`${this.config.apiBase}/merchant/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appSecret: this.config.appSecret }),
    });

    if (!res.ok) {
      throw new Error(`Failed to request Fabric Token: ${res.statusText}`);
    }

    const data = await res.json();
    return data.token || data.access_token || "";
  }

  /**
   * Step 2: Initialize a prepaid order on the Telebirr Fabric gateway
   */
  public async initiatePayment(
    params: FabricOrderParams
  ): Promise<FabricOrderResponse> {
    const timestamp = this.getTimestamp();
    const nonce = this.generateNonce();

    // 1. Build the transaction payload parameters
    const orderPayload = {
      appId: this.config.merchantAppId,
      merch_code: this.config.merchantCode,
      nonce,
      notifyUrl: params.notifyUrl,
      outTradeNo: params.outTradeNo,
      receiveName: "TransitFlow",
      returnUrl: params.returnUrl,
      shortCode: this.config.merchantCode,
      subject: params.subject,
      timeoutExpress: params.timeoutExpress || "30",
      timestamp,
      totalAmount:
        typeof params.amount === "number"
          ? params.amount.toFixed(2)
          : params.amount,
      tradeType: "Checkout",
    };

    // 2. Generate signing string by sorting keys alphabetically
    const stringToSign = generatePayloadString(orderPayload);

    // 3. Create SHA256withRSA signature
    const signature = signSHA256withRSA(stringToSign, this.config.privateKey);

    // 4. In the Fabric API, the payload is often wrapped in RSA encryption using the Telebirr Public Key.
    // Encrypting the payload string (JSON) using Telebirr's Public Key.
    const ussdJson = JSON.stringify({ ...orderPayload, sign: signature });
    
    // RSA Encrypt the payload JSON using Telebirr Public Key
    const formattedPublicKey = formatPublicKey(this.config.publicKey);
    let encryptedUssd = ussdJson;
    if (formattedPublicKey) {
      const buffer = Buffer.from(ussdJson, "utf8");
      const encrypted = crypto.publicEncrypt(
        {
          key: formattedPublicKey,
          padding: crypto.constants.RSA_PKCS1_PADDING,
        },
        buffer
      );
      encryptedUssd = encrypted.toString("base64");
    }

    // 5. Get authentication token
    const token = await this.getFabricToken();

    // 6. Make request to Telebirr preOrder API
    const res = await fetch(`${this.config.apiBase}/merchant/preOrder`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        appid: this.config.fabricAppId,
        sign: encryptedUssd,
      }),
    });

    if (!res.ok) {
      throw new Error(`Telebirr preOrder failed: ${res.status} ${res.statusText}`);
    }

    const data = await res.json();

    return {
      rawResponse: data,
      checkoutUrl: data.data?.toPayUrl || data.toPayUrl || "",
      orderNo: params.outTradeNo,
    };
  }

  /**
   * Step 3: Verify the SHA256withRSA callback signature from Telebirr webhook
   */
  public verifyCallback(payload: Record<string, any>): boolean {
    const { sign, ...rest } = payload;
    if (!sign) return false;

    // Sort parameters to rebuild string-to-sign
    const stringToVerify = generatePayloadString(rest);

    return verifySHA256withRSA(
      stringToVerify,
      sign,
      this.config.publicKey
    );
  }

  /**
   * Placeholder function for handling the asynchronous decryption of the
   * Telebirr payment completion webhook notice payload.
   */
  public decryptWebhookNotice(
    encryptedPayloadBase64: string,
    decryptionKey?: string
  ): string {
    const key = decryptionKey || this.config.privateKey;
    if (!key) {
      throw new Error("Private key is required to decrypt the webhook notice");
    }

    try {
      // ────────────────────────────────────────────────────────────
      // Option A: If the webhook payload is encrypted using RSA-PKCS1
      // ────────────────────────────────────────────────────────────
      const privateKey = formatPrivateKey(key);
      const buffer = Buffer.from(encryptedPayloadBase64, "base64");
      
      const decrypted = crypto.privateDecrypt(
        {
          key: privateKey,
          padding: crypto.constants.RSA_PKCS1_PADDING,
        },
        buffer
      );
      
      return decrypted.toString("utf8");
    } catch (rsaError) {
      // ────────────────────────────────────────────────────────────
      // Option B: If the webhook payload is encrypted using AES-128-CBC
      // (some Fabric integrations decrypt using an API Secret / Key via AES)
      // ────────────────────────────────────────────────────────────
      try {
        const secret = decryptionKey || this.config.appSecret;
        if (!secret) throw rsaError;

        // MD5 of AppSecret is commonly used as the AES Key
        const aesKey = crypto.createHash("md5").update(secret).digest();
        // Telebirr AES decryption typically uses the first 16 bytes as IV or IV is all zeros
        const iv = Buffer.alloc(16, 0); 
        
        const decipher = crypto.createDecipheriv("aes-128-cbc", aesKey, iv);
        decipher.setAutoPadding(true);
        
        let decrypted = decipher.update(encryptedPayloadBase64, "base64", "utf8");
        decrypted += decipher.final("utf8");
        
        return decrypted;
      } catch (aesError) {
        throw new Error(
          `Decryption failed for both RSA and AES. RSA: ${(rsaError as Error).message}. AES: ${(aesError as Error).message}`
        );
      }
    }
  }
}
