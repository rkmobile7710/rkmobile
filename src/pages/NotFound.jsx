import { Link } from 'react-router-dom'
import { EmptyState } from '../components/States.jsx'
import { useSeo } from '../hooks/useSeo.js'

export default function NotFound() {
  useSeo({ title: 'Page not found', noindex: true })
  return <div className="container-x py-16"><EmptyState as="h1" title="Page not found" text="The page you are looking for does not exist." action={<Link to="/" className="btn btn-primary">Go Home</Link>} /></div>
}
