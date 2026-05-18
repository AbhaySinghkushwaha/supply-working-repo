import {
  Component,
  ViewChildren,
  QueryList,
  ElementRef,
  OnDestroy
} from '@angular/core';
import { Router } from '@angular/router';
import { HttpService } from '../../services/http.service';

@Component({
  selector: 'app-forgot-password',
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.scss']
})
export class ForgotPasswordComponent implements OnDestroy {

  @ViewChildren('otpBox') otpBoxes!: QueryList<ElementRef<HTMLInputElement>>;

  currentStep: 'email' | 'otp' | 'reset' | 'success' = 'email';

  email = '';
  emailLoading = false;

  otpDigits: string[] = ['', '', '', '', '', ''];
  otpLoading = false;
  maxOtpAttempts = 3;
  otpAttempts = 0;
  otpLocked = false;

  otpTimer = 60;
  canResendOtp = false;
  private otpInterval: any = null;

  otpExpirySeconds = 300;
  otpExpiryDisplay = '5:00';
  private expiryInterval: any = null;

  newPassword = '';
  confirmNewPassword = '';
  showNewPassword = false;
  showConfirmNewPassword = false;
  resetLoading = false;

  message = '';
  messageType: 'success' | 'error' | 'warning' | '' = '';

  constructor(
    private http: HttpService,
    private router: Router
  ) {}

  ngOnDestroy() {
    this.clearAllTimers();
  }

  trackByIndex = (index: number) => index;

  // ================= STEP 1: SEND OTP =================
  sendOtp() {
    this.message = '';
    this.messageType = '';

    if (!this.email || !this.email.includes('@')) {
      this.message = 'Please enter a valid email address.';
      this.messageType = 'error';
      return;
    }

    this.emailLoading = true;

    this.http.forgotPasswordSendOtp({ email: this.email }).subscribe({
      next: (res: any) => {
        this.emailLoading = false;
        this.currentStep = 'otp';
        this.otpAttempts = 0;
        this.otpLocked = false;
        this.message = res?.message || 'OTP sent! Check your email.';
        this.messageType = 'success';
        this.startResendTimer();
        this.startExpiryTimer();
        setTimeout(() => this.focusOtp(0), 200);
      },
      error: (err) => {
        this.emailLoading = false;
        this.message = err?.error?.message || 'Failed to send OTP. Please check your email and try again.';
        this.messageType = 'error';
      }
    });
  }

  // ================= STEP 2: VERIFY OTP =================
  verifyOtp() {
    this.message = '';
    this.messageType = '';

    const otp = this.otpDigits.join('');

    if (otp.length !== 6) {
      this.message = 'Please enter the complete 6-digit OTP.';
      this.messageType = 'warning';
      return;
    }

    if (this.otpExpirySeconds <= 0) {
      this.message = 'OTP expired. Please resend a new code.';
      this.messageType = 'error';
      return;
    }

    if (this.otpLocked) {
      this.message = 'Too many failed attempts. Please request a new OTP.';
      this.messageType = 'error';
      return;
    }

    this.otpLoading = true;

    this.http.forgotPasswordVerifyOtp({ email: this.email, otp }).subscribe({
      next: (res: any) => {
        this.otpLoading = false;
        this.clearAllTimers();
        this.currentStep = 'reset';
        this.message = res?.message || 'OTP verified! Set your new password.';
        this.messageType = 'success';
      },
      error: (err) => {
        this.otpLoading = false;
        this.otpAttempts++;

        const remaining = this.maxOtpAttempts - this.otpAttempts;

        if (this.otpAttempts >= this.maxOtpAttempts) {
          this.otpLocked = true;
          this.message = 'Too many failed attempts. Please request a new OTP.';
          this.messageType = 'error';
          this.resetOtpInputs();
          return;
        }

        this.message = (err?.error?.message || 'Invalid OTP.') + ` (${remaining} attempt${remaining === 1 ? '' : 's'} left)`;
        this.messageType = 'error';
        this.resetOtpInputs();
        setTimeout(() => this.focusOtp(0), 100);
      }
    });
  }

  // ================= STEP 3: RESET PASSWORD =================
  resetPassword() {
    this.message = '';
    this.messageType = '';

    if (!this.newPassword) {
      this.message = 'Please enter a new password.';
      this.messageType = 'error';
      return;
    }

    if (this.newPassword.length < 4) {
      this.message = 'Password must be at least 4 characters.';
      this.messageType = 'error';
      return;
    }

    if (this.newPassword !== this.confirmNewPassword) {
      this.message = 'Passwords do not match.';
      this.messageType = 'error';
      return;
    }

    this.resetLoading = true;

    this.http.resetPassword({
      email: this.email,
      newPassword: this.newPassword
    }).subscribe({
      next: () => {
        this.resetLoading = false;
        this.currentStep = 'success';
        this.message = 'Password reset successful!';
        this.messageType = 'success';
      },
      error: (err) => {
        this.resetLoading = false;
        this.message = err?.error?.message || 'Failed to reset password. Please try again.';
        this.messageType = 'error';
      }
    });
  }

  // ================= RESEND OTP =================
  resendOtp() {
    if (this.otpTimer > 0) return;

    this.message = '';
    this.messageType = '';
    this.otpAttempts = 0;
    this.otpLocked = false;
    this.emailLoading = true;
    this.resetOtpInputs();

    this.http.forgotPasswordSendOtp({ email: this.email }).subscribe({
      next: (res: any) => {
        this.emailLoading = false;
        this.message = res?.message || 'New OTP sent!';
        this.messageType = 'success';
        this.startResendTimer();
        this.startExpiryTimer();
        setTimeout(() => this.focusOtp(0), 200);
      },
      error: (err) => {
        this.emailLoading = false;
        this.message = err?.error?.message || 'Failed to resend OTP.';
        this.messageType = 'error';
      }
    });
  }

  // ================= OTP INPUT HELPERS =================
  private focusOtp(i: number) {
    queueMicrotask(() => {
      const boxes = this.otpBoxes?.toArray();
      if (boxes && boxes[i]) boxes[i].nativeElement.focus();
    });
  }

  private resetOtpInputs() {
    this.otpDigits = ['', '', '', '', '', ''];
    queueMicrotask(() => {
      const boxes = this.otpBoxes?.toArray();
      if (boxes?.length) boxes.forEach(b => (b.nativeElement.value = ''));
    });
  }

  onOtpInput(e: Event, i: number) {
    const input = e.target as HTMLInputElement;
    const raw = (input.value || '').replace(/\D/g, '');
    const digit = raw ? raw[raw.length - 1] : '';
    this.otpDigits[i] = digit;
    input.value = digit;
    if (digit && i < 5) this.focusOtp(i + 1);
    this.message = '';
    this.messageType = '';
  }

  onOtpKeyDown(e: KeyboardEvent, i: number) {
    if (e.key === 'Backspace') {
      if (this.otpDigits[i]) { this.otpDigits[i] = ''; (e.target as HTMLInputElement).value = ''; return; }
      if (i > 0) {
        this.otpDigits[i - 1] = '';
        this.focusOtp(i - 1);
        queueMicrotask(() => { const b = this.otpBoxes?.toArray(); if (b?.[i - 1]) b[i - 1].nativeElement.value = ''; });
      }
      return;
    }
    if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); this.focusOtp(i - 1); }
    if (e.key === 'ArrowRight' && i < 5) { e.preventDefault(); this.focusOtp(i + 1); }
    if (e.key.length === 1 && !/^[0-9]$/.test(e.key)) e.preventDefault();
  }

  onOtpPaste(e: ClipboardEvent) {
    const text = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!text) return;
    e.preventDefault();
    this.otpDigits = ['', '', '', '', '', ''];
    for (let i = 0; i < text.length; i++) this.otpDigits[i] = text[i];
    queueMicrotask(() => {
      const boxes = this.otpBoxes?.toArray();
      if (boxes?.length) for (let i = 0; i < 6; i++) boxes[i].nativeElement.value = this.otpDigits[i] || '';
      this.focusOtp(Math.min(text.length, 5));
    });
  }

  // ================= TIMERS =================
  private startResendTimer() {
    this.otpTimer = 60;
    this.canResendOtp = false;
    if (this.otpInterval) clearInterval(this.otpInterval);
    this.otpInterval = setInterval(() => {
      this.otpTimer--;
      if (this.otpTimer <= 0) { clearInterval(this.otpInterval!); this.otpInterval = null; this.canResendOtp = true; }
    }, 1000);
  }

  private startExpiryTimer() {
    this.otpExpirySeconds = 300;
    this.updateExpiryDisplay();
    if (this.expiryInterval) clearInterval(this.expiryInterval);
    this.expiryInterval = setInterval(() => {
      this.otpExpirySeconds--;
      this.updateExpiryDisplay();
      if (this.otpExpirySeconds <= 0) { clearInterval(this.expiryInterval!); this.expiryInterval = null; }
    }, 1000);
  }

  private updateExpiryDisplay() {
    const m = Math.floor(this.otpExpirySeconds / 60);
    const s = this.otpExpirySeconds % 60;
    this.otpExpiryDisplay = `${m}:${s.toString().padStart(2, '0')}`;
  }

  private clearAllTimers() {
    if (this.otpInterval) { clearInterval(this.otpInterval); this.otpInterval = null; }
    if (this.expiryInterval) { clearInterval(this.expiryInterval); this.expiryInterval = null; }
  }

  // ================= NAVIGATION =================
  goToLogin() { this.router.navigate(['/login']); }

  goBackToEmail() {
    this.currentStep = 'email';
    this.message = '';
    this.messageType = '';
    this.otpAttempts = 0;
    this.otpLocked = false;
    this.clearAllTimers();
    this.resetOtpInputs();
  }

  toggleNewPassword() { this.showNewPassword = !this.showNewPassword; }
  toggleConfirmNewPassword() { this.showConfirmNewPassword = !this.showConfirmNewPassword; }
}