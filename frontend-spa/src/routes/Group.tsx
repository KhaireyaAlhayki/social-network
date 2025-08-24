import { useParams, Link } from 'react-router-dom'

export default function Group() {
  const { id } = useParams()
  return (
    <div className="max-w-5xl mx-auto p-6">
      <h1 className="text-2xl font-semibold">Group</h1>
      <p className="text-gray-600 mt-2">Group ID: <span className="font-mono">{id}</span></p>
      <div className="mt-6 flex gap-3">
        <Link to="/dashboard" className="text-blue-600 hover:underline">Back to Dashboard</Link>
      </div>
    </div>
  )
}
