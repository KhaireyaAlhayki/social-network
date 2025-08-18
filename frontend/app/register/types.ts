export interface RegisterForm {
  email: string;
  password: string;
  confirmPassword: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  nickname: string;
  about_me: string;
  avatar?: FileList;
}
