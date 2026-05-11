import NextAuth, { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import jwt from "jsonwebtoken";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Email",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "you@example.com" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        try {
          // Send the credentials to our new Python verification endpoint!
          const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/users/verify`, {
            method: 'POST',
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: credentials.email,
              password: credentials.password,
            })
          });

          const user = await res.json();

          // If Python says it's a match, return the real user data
          if (res.ok && user) {
            return user; // This contains the { id, name, email } from PostgreSQL
          }
          
          // If Python throws a 401 Unauthorized, reject the login
          return null;
        } catch (error) {
          console.error("Auth error:", error);
          return null;
        }
      }
    })
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async jwt({ token, user }) {
      // This only runs when the user logs in for the first time
      if (user) {
        token.sub = user.id;
        token.email = user.email;
        token.name = user.name; // Grab the REAL name from the database
        
        // Generate our backend-compatible JWT
        token.apiToken = jwt.sign(
          { sub: user.id, email: user.email }, 
          process.env.NEXTAUTH_SECRET as string, 
          { expiresIn: '1d' }
        );
      }
      return token;
    },
    async session({ session, token }) {
      // This runs every time the frontend needs the user data
      if (session.user) {
        // @ts-ignore
        session.user.id = token.sub;
        session.user.name = token.name as string; // Pass the real name to the UI
        session.user.email = token.email as string;
        // @ts-ignore
        session.apiToken = token.apiToken;
      }
      return session;
    }
  },
  pages: {
    signIn: '/login', 
  }
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };