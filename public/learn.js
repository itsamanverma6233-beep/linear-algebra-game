export const lessons=[
 ['A vector has ordered components. A matrix organizes entries in rows and columns.','Try writing a two-entry vector and a matrix with that vector as a column.','The first column of [[2,0],[3,1]] is the vector (2,3).'],
 ['A solution satisfies every equation in a system. Row operations preserve its solution set.','Write two equations and look for a pivot or a free variable.','The system x+y=3, y=1 has pivots in both columns and the unique solution (2,1).'],
 ['A linear map preserves addition and scalar multiplication.','Apply the map to the two standard basis vectors.','T(x,y)=(2x,y) has matrix diag(2,1), since its columns are T(1,0) and T(0,1).'],
 ['A square matrix is invertible exactly when its determinant is nonzero.','Compare a diagonal matrix with one whose diagonal contains zero.','diag(2,3) has determinant 6 and inverse diag(1/2,1/3).'],
 ['A basis spans its space and is linearly independent. Rank is the dimension of the column space.','Find a spanning set. Can you remove a vector without changing its span?','The columns (1,0) and (2,0) span a line. The first alone is a basis, so the matrix has rank one.'],
 ['A nonzero vector v is an eigenvector of A when Av equals a scalar multiple of v.','Try a diagonal matrix and a vector along a coordinate axis.','For A=diag(2,3), A(0,1)=(0,3), so (0,1) has eigenvalue 3.'],
 ['Two real vectors are orthogonal when their dot product is zero.','Try two perpendicular vectors and compute their dot product.','The dot product of (1,1) and (1,−1) is zero, so they form an orthogonal basis of the plane.'],
 ['A real symmetric matrix equals its transpose and has an orthonormal eigenbasis.','Check symmetry, then look for perpendicular eigenvectors.','The symmetric matrix [[0,1],[1,0]] has perpendicular eigenvectors (1,1) and (1,−1) with eigenvalues 1 and −1.']
];
export const missions=['Connect cards from two modules','Connect at least two board cards','Play a three-point card'];
