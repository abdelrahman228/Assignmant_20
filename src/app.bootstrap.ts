import type { Express, Request, Response, NextFunction } from 'express';
import express from 'express';
import { authRouter, PostRouter, StoryRouter, userRouter } from './modules';
import cors from 'cors';
import { globalErrorHandler } from './middleware';
import { PORT } from './config/config';
import connectDB from './DB/connection.db';
import { redisService } from './common/services';
import { notificationRouter } from './modules/notification';

export const bootstrap = async ():Promise<void> => {
    const app: Express = express();
// global middlewares
    app.use(cors(), express.json());
//base routing
    // app.post('/send-notification', async (req: Request, res: Response, next: NextFunction):Promise<express.Response> => {
    //     console.log({token:req.body.token});
    //     await notificationService.sendNotification({
    //         token: req.body.token,
    //         data: {
    //             title: "First time",
    //             body: "Hello world"
    //         }
    //     });
    //     return res.status(200).json({ message: "Landing page successful" });
    // });


    app.get('/', (req: Request, res: Response, next: NextFunction) => {
        res.send('Hello World!');
    });

    
    // app-routing
    app.use('/auth', authRouter)
    app.use("/user", userRouter)
    app.use("/post", PostRouter)
    app.use("/notification", notificationRouter)
    app.use("/story", StoryRouter)
//invalid route handling
    app.use('/*dummy', (req: Request, res: Response, next: NextFunction) => {
        res.status(404).json({ message: "Not Found" });
    });
    //application error
    app.use(globalErrorHandler);

    
    //DB 
    await connectDB()
    await redisService.connect()

    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT} 🚀`);
    });
    console.log("Application bootstrapp successfully👌");
    
}