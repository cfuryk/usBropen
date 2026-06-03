import { Link } from 'react-router-dom'
import { useCourses } from '@/hooks/useCourses'
import { Card, Spinner } from '@/components/ui'

export function CourseListPage() {
  const { courses, loading } = useCourses()

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
<<<<<<< HEAD
        <h2 className="text-xl font-bold text-brand">Courses</h2>
        <Link
          to="/courses/new"
          className="inline-flex items-center bg-brand text-white px-4 h-9 rounded-lg text-sm font-semibold hover:bg-brand-hover"
=======
        <h2 className="text-xl font-bold text-white">Courses</h2>
        <Link
          to="/courses/new"
          className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-green-700"
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
        >
          + New Course
        </Link>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : courses.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <p className="text-4xl mb-2">🗺</p>
<<<<<<< HEAD
          <p className="font-medium text-muted">No courses yet</p>
          <p className="text-sm text-muted">Add a course to get started.</p>
=======
          <p className="font-medium text-gray-400">No courses yet</p>
          <p className="text-sm">Add a course to get started.</p>
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {courses.map((course) => (
            <Link key={course.courseId} to={`/courses/${course.courseId}`}>
<<<<<<< HEAD
              <Card className="p-4 hover:border-card-border transition-colors">
                <p className="font-semibold text-brand">{course.name}</p>
                <p className="text-sm text-muted">{course.tees.length} tee set{course.tees.length !== 1 ? 's' : ''}</p>
=======
              <Card className="p-4 hover:border-gray-600 transition-colors">
                <p className="font-semibold text-white">{course.name}</p>
                <p className="text-sm text-gray-500">{course.tees.length} tee set{course.tees.length !== 1 ? 's' : ''}</p>
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
