
import { Component, OnInit } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { CheckboxModule } from "primeng/checkbox";
import { CardModule } from "primeng/card";
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { IconField } from "primeng/iconfield";
import { InputIconModule } from "primeng/inputicon";
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
//import { AuthService } from '../../services/auth-service';
import { Route, Router } from '@angular/router';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    CheckboxModule,
    CardModule,
    InputTextModule,
    ButtonModule,
    IconField,
    InputIconModule,
    InputGroupModule,
    InputGroupAddonModule
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login implements OnInit {

  loginForm!: FormGroup;
  showPassword = false;
  loginError: string | null = null;
  isLoading = false;

  constructor(
    private formBuilder: FormBuilder,
    //private authService: AuthService,
    private router: Router
  ) { }

  ngOnInit(): void {
    this.loginForm = this.formBuilder.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]],
      lembrarLogin: [false]
    });

    this.loginForm.valueChanges.subscribe(() => {
      if (this.loginError) {
        this.loginError = null;
      }
    });

    this.loadRememberMe();
  }



  loadRememberMe(): void {
    const rememberMe = localStorage.getItem('rememberMe');
    if (rememberMe) {
      this.loginForm.patchValue({
        email: rememberMe,
        lembrarLogin: true
      });
    }
  }

  login() {
    // this.loginError = null;

    // if (this.loginForm.valid) {

    //   this.isLoading = true;

    //   const credentials = {
    //     email: this.loginForm.value.email,
    //     password: this.loginForm.value.password
    //   };

    //   this.authService.login(credentials).subscribe({
    //     next: (response) => {
    //       this.isLoading = false;
    //       this.router.navigate(['/home']);
    //     },
    //     error: (err) => {
    //       this.isLoading = false;
    //       this.loginError = 'E-mail ou senha inválidos. Por favor, tente novamente.';
    //     }
    //   });

    //   if (this.loginForm.get('lembrarLogin')?.value) {
    //     localStorage.setItem('lembrarLoginEmail', this.loginForm.get('email')?.value);
    //   } else {
    //     localStorage.removeItem('lembrarLoginEmail');
    //   }

    // } else {
    //   console.log('Formulário inválido!');
    //   this.loginForm.markAllAsTouched();
    // }
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }
}