import RegisterForm from '../features/register/RegisterForm'

export default function Register() {
  return (
    <div className="max-w-xl mx-auto p-6">
      <div className="bg-white border rounded-xl shadow-sm p-6">
        <h1 className="text-2xl font-semibold mb-4">Create your account</h1>
        <RegisterForm />
      </div>
    </div>
  )
}
