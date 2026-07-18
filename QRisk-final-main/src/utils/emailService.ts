interface EmailResponse {
  success: boolean;
  simulated: boolean;
  error?: string;
}

/**
 * Sends a verification code (OTP) to the specified email using EmailJS.
 * If credentials are not configured, it falls back to simulation mode.
 */
export const sendVerificationEmail = async (
  name: string,
  email: string,
  otpCode: string
): Promise<EmailResponse> => {
  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

  // Check if credentials are fully configured
  const isConfigured = serviceId && templateId && publicKey;

  if (!isConfigured) {
    console.warn(
      `[Email Service] EmailJS credentials not fully configured in environment variables.\n` +
      `Falling back to local simulation mode.\n` +
      `To send real emails, set VITE_EMAILJS_SERVICE_ID, VITE_EMAILJS_TEMPLATE_ID, and VITE_EMAILJS_PUBLIC_KEY in your .env file.`
    );
    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return {
      success: true,
      simulated: true
    };
  }

  // Print the generated OTP before calling EmailJS
  console.log("Generated Verification OTP:", otpCode);

  try {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        template_params: {
          to_name: name,
          name: name,
          to_email: email,
          email: email,
          otp_code: otpCode,
          code: otpCode,
          passcode: otpCode
        }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        success: false,
        simulated: false,
        error: `EmailJS error: ${response.statusText} (${errorText})`
      };
    }

    return {
      success: true,
      simulated: false
    };
  } catch (error: any) {
    return {
      success: false,
      simulated: false,
      error: error.message || 'An unexpected error occurred while sending email.'
    };
  }
};
